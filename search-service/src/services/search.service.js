const {esClient, TRAIN_INDEX, STATION_INDEX} = require('../config/elasticsearch');
const logger = require('../config/logger');


const createSeatSummary = (seats = []) => {
    const summary = { total: 0, LOWER: 0, MIDDLE: 0, UPPER: 0, SIDE_LOWER: 0, SIDE_UPPER: 0 };
    for (const seat of seats) {
        summary.total++;
        if (summary[seat.seatType] !== undefined) {
            summary[seat.seatType]++;
        }
    }
    return summary;
};

const indexStation = async(event)=>{
    const station = event.data

    if(!station || !station.id){
        throw new Error('Station-created event is missing station data or ID');
    }

    try {
        await esClient.index({
            index:STATION_INDEX,
            id: station.id,
            document :{
                stationId: station.id,
                name: station.name,
                code: station.code,
                city: station.city,
                suggest:{
                    input :[station.name, station.code, station.city].filter
                    (Boolean),
                    weight:10
                }
            },
            refresh: true,
        })
        logger.info(`Indexed station ${station.name} ${station.code}`)
    } catch (error) {
        logger.error('Failed to index station', { stationId: station.id, err: error });
        throw error;
    }
}

const indexTrain = async (train) => {
    if (!train || !train.id) {
        throw new Error('Train-created event is missing the train ID');
    }

    await esClient.update({
        index: TRAIN_INDEX,
        id: train.id,
        doc: {
            trainId: train.id,
            trainNumber: train.trainNumber,
            trainName: train.trainName,
            seatSummary: createSeatSummary(train.seats),
        },
        doc_as_upsert: true,
        retry_on_conflict: 3,
        refresh: true,
    });

    logger.info(`Indexed train ${train.trainNumber}`);
};

const indexTrainRoute = async (routeEvent) => {
    const { trainId, routeStations } = routeEvent || {};
    if (!trainId || !Array.isArray(routeStations)) {
        throw new Error('Route-created event is missing trainId or routeStations');
    }

    const route = routeStations.map((routeStation) => {
        if (!routeStation.station) {
            throw new Error(`Route station ${routeStation.stationId} is missing station details`);
        }

        return {
            stationId: routeStation.station.id,
            stationName: routeStation.station.name,
            stationCode: routeStation.station.code,
            sequenceNumber: routeStation.sequenceNumber,
            arrivalTime: routeStation.arrivalTime,
            departureTime: routeStation.departureTime,
            distanceFromOrigin: routeStation.distanceFromOrigin,
        };
    });

    await esClient.update({
        index: TRAIN_INDEX,
        id: trainId,
        doc: { trainId, route },
        doc_as_upsert: true,
        retry_on_conflict: 3,
        refresh: true,
    });

    for (const routeStation of routeStations) {
        await indexStation({ data: routeStation.station });
    }
    logger.info(`Indexed route for train ${trainId} with ${routeStations.length} stations`);
};

const indexSchedule = async (scheduleEvent) => {
     const { scheduleId, trainId, departureDate, status, seats } = scheduleEvent;
     if (!scheduleId || !trainId || !departureDate) {
          throw new Error('Schedule-created event is missing scheduleId, trainId, or departureDate');
     }

     const totalSeats = seats ? seats.length : 0;

     try {
          await esClient.update({
               index: TRAIN_INDEX,
               id: trainId,
               scripted_upsert: true,
               script: {
                    source: `
            if (ctx._source.schedules == null) { ctx._source.schedules = []; }
            // Remove existing schedule with same id (idempotent)
            ctx._source.schedules.removeIf(s -> s.scheduleId == params.scheduleId);
            ctx._source.schedules.add(params.newSchedule);
          `,
                    params: {
                         scheduleId,
                         newSchedule: {
                              scheduleId,
                              departureDate,
                              status,
                              available: totalSeats,
                              locked: 0,
                              booked: 0,
                         },
                    },
               },
               upsert: {
                    trainId,
                    schedules: [],
               },
               retry_on_conflict: 3,
               refresh: true,
          });
          logger.info(`Indexed schedule ${scheduleId} for train ${trainId}`);
     } catch (err) {
          logger.error('Failed to index schedule', {
               scheduleId,
               trainId,
               err,
          });
          throw err;
     }
};

const searchTrains = async(from, to, date)=>{
    const fromStation = await resolveStation(from);
    const toStation = await resolveStation(to);
    if(!fromStation) return{trains:[], message:`Station ${from} not found`}
    if(!toStation) return{trains:[], message:`Station ${to} not found`}

    const query = {
        bool:{
            must:[
                {
                    nested:{
                        path:'route',
                        query:{term:{'route.stationId': fromStation.stationId}},
                        inner_hits:{name:'from_station'},
                    },
                },
                {
                    nested:{
                        path:'route',
                        query:{term:{'route.stationId':toStation.stationId}},
                        inner_hits: {name:'to_station'},
                    }
                }
            ]
        }
    }
    const result = await esClient.search({
        index:TRAIN_INDEX,
        query,
        size: 50
    })

    const trains = result.hits.hits.map((hit)=>{
        const src =hit._source;
        const fromHit = hit.inner_hits.from_station.hits.hits[0]._source;
        const toHit = hit.inner_hits.to_station.hits.hits[0]._source;

        if(!fromHit || !toHit || fromHit.sequenceNumber >= toHit.sequenceNumber){
            return null;
        }
        let scheduleInfo = null;
        if(date && src.schedules && src.schedules.length > 0){
            scheduleInfo = src.schedules.find(
                (s)=>s.status === 'ACTIVE' && String(s.departureDate).slice(0, 10) === date
            ) || null;
        }
        return {
            trainId: src.trainId,
            trainNumber: src.trainNumber,
            trainName: src.trainName,
            from:{ name: fromHit.stationName, code: fromHit.stationCode, departure:fromHit.departureTime},
            to:{name: toHit.stationName, code: toHit.stationCode, arrival:toHit.arrivalTime},
            seatSummary: src.seatSummary,
            schedule:scheduleInfo
        }
    })
    .filter(Boolean);

    return{
        from:{ resolved: fromStation.name, code: fromStation.code},
        to:{ resolved: toStation.name, code:toStation.code},
        date: date || 'any',
        count: trains.length,
        trains
    }
}

const resolveStation = async(input)=>{
    //1. Try exact code match
    const exactResult =await esClient.search({
        index:STATION_INDEX,
        query:{term:{code:input.toUpperCase()}},
        size:1
    });
    if(exactResult.hits.hits.length>0){
        return exactResult.hits.hits[0]._source;
    }
    //2. completion Suggester(Handles typos like "Dehli"->"delhi")
    try{
        const suggestResult = await esClient.search({
            index: STATION_INDEX,
            suggest :{
                station_suggest:{
                    prefix:input,
                    completion:{
                        field:'suggest',
                        fuzzy: {fuzziness:'AUTO'},
                        size:1,
                    }
                }
            }
        })
        const options = suggestResult.suggest?.station_suggest?.[0]?.options || [];

        if(options.length>0){
            return options[0]._source;
        }
    }
    catch(err){
        logger.warn(`Suggest Fallback failed: ${err.message}`)
    }

    //3. Fuzzy match on name

    const fuzzyResult = await esClient.search({
        index: STATION_INDEX,
        query:{
            multi_match:{
                query:input,
                fields:['name','city'],
                fuzziness:'AUTO',
                prefix_length:1
            }
        },
        size:1,
    })
    return fuzzyResult.hits.hits.length > 0 ? fuzzyResult.hits.hits[0]._source : null;
}

const autocomplete = async(prefix)=>{
    const result = await esClient.search({
        index:STATION_INDEX,
        suggest:{
            station_suggest:{
                prefix,
                completion:{
                    field:'suggest',
                    fuzzy:{fuzziness:'AUTO'},
                    size:10
                }
            }
        }
    })
    const options = result.suggest?.station_suggest?.[0]?.options || [];

    return options.map((o)=>({
        name:o._source.name,
        code:o._source.code,
        stationId:o._source.stationId
    }))
}
/**
 * When inventory changes (seat booked/released), update availability counts.
 */
const updateSeatAvailability = async (event) => {
     const { scheduleId, trainId, available, locked, booked } = event;

     try {
          await esClient.update({
               index: TRAIN_INDEX,
               id: trainId,
               script: {
                    source: `
            if (ctx._source.schedules != null) {
              for (def s : ctx._source.schedules) {
                if (s.scheduleId == params.scheduleId) {
                  s.available = params.available;
                  s.locked    = params.locked;
                  s.booked    = params.booked;
                }
              }
            }
          `,
                    params: { scheduleId, available: available || 0, locked: locked || 0, booked: booked || 0 },
               },
               refresh: true,
          });
          logger.info(`Updated availability for schedule ${scheduleId}`);
     } catch (err) {
          // The highest-volume handler: fires on every seat lock/unlock/confirm/cancel.
          // Losing these is what makes search show phantom availability.
          rethrowEsError(err, 'Update seat availability', { scheduleId, trainId });
     }
};
/**
 * When admin cancels a schedule, update its status in ES.
 * Event shape: { eventType, data: { id, trainId, status: 'CANCELLED', ... }, timestamp }
 */
const cancelSchedule = async (event) => {
     const schedule = event.data;
     if (!schedule) return;

     try {
          await esClient.update({
               index: TRAIN_INDEX,
               id: schedule.trainId,
               script: {
                    source: `
            if (ctx._source.schedules != null) {
              for (def s : ctx._source.schedules) {
                if (s.scheduleId == params.scheduleId) {
                  s.status = 'CANCELLED';
                }
              }
            }
          `,
                    params: { scheduleId: schedule.id },
               },
               refresh: true,
          });
          logger.info(`Cancelled schedule ${schedule.id} for train ${schedule.trainId}`);
     } catch (err) {
          rethrowEsError(err, 'Cancel schedule', { scheduleId: schedule.id, trainId: schedule.trainId });
     }
};

module.exports= {
    indexTrain,
    indexStation,
    indexTrainRoute,
    indexSchedule,
    searchTrains,
    autocomplete,
    updateSeatAvailability,
    cancelSchedule
}