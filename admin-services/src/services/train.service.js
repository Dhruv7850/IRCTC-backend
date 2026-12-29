const { includes } = require("zod");
const logger = require("../config/logger");
const prisma = require("../config/prisma");
const { ConflictError, BadRequestError, NotFoundError } = require("../utils/error");
const adminProducer = require("../kafka/producer/admin.producer");



const createTrain = async(data)=>{
    const {trainNumber, trainName, coachName, seats} =data;
    const existing = await prisma.train.findUnique({
        where:{trainNumber}
    })

    if(existing){
        throw new ConflictError("Train already exists !");
    }

    const seatNumber = seats.map((s)=>s.seatNumber);
    if(new Set(seatNumber).size !==seatNumber.length){
        throw new BadRequestError("Duplicate seat number found")
    }


    const train = await prisma.train.create({
        data:{
            trainNumber,
            trainName,
            coachName: coachName || 'AC',
            totalSeats: seats.length,
            seats :{
                create: seats.map((seat) => ({
                         seatNumber: seat.seatNumber,
                         seatType: seat.seatType,
                         price: seat.price
                    }))
        }
    },
    include:{seats : {orderBy:{seatNumber: 'asc'}}}
})

await adminProducer.publishTrainCreated(train).catch((err)=>{
        logger.error(`Failed to publish train created event: ${err.message}`)
    });
return train
}

const createRoute = async(data)=>{
    const{trainId, stations} =data;

    const train = await prisma.train.findUnique({
        where: {id: trainId}
    });

    if(!train){
        throw new NotFoundError("Train not found");
    }
    const existingRoute = await prisma.route.findUnique({
        where: {trainId}
    })
    if(existingRoute){
        throw new ConflictError("Route already exists for this train");
    }

    const stationIds = stations.map((station)=> station.stationId);

    if(stationIds.some((stationId) => !stationId)){
        throw new BadRequestError("Each station must include a stationId");
    }
    if(new Set(stationIds).size !== stationIds.length){
        throw new BadRequestError("Duplicate station IDs are not allowed in a route");
    }

    const existingStation = await prisma.station.findMany({
        where:{id:{in:stationIds}}
    })

    if(existingStation.length !== stationIds.length){
        throw new BadRequestError("One or more station IDs are invalid")
    }


    const sorted = [...stations].sort((a,b)=> a.sequenceNumber- b.sequenceNumber);

    for(let i = 0;i<sorted.length;i++){
        if(sorted[i].sequenceNumber!==i+1){
            throw new BadRequestError("Sequence number should be continous starting from 1")
        }
    }

    const route = await prisma.route.create({
        data:{
            trainId,
            routeStations:{
                create:stations.map((s)=>({
                    stationId : s.stationId,
                    sequenceNumber: s.sequenceNumber,
                    arrivalTime: s.arrivalTime,
                    departureTime: s.departureTime,
                    distanceFromOrigin: s.distanceFromOrigin || 0
                }))
            }
        },
        include:{
            routeStations:{
                include:{station:true},
                orderBy: {sequenceNumber:'asc'}
            }
        }
    })
    await adminProducer.publishRouteCreated(route);
    return route
}
const getTrainById = async(id)=>{
    const train = await prisma.train.findUnique({
        where:{id},
        include: {
            seats:{orderBy:{seatNumber:'asc'}},
            route: {
                include:{
                    routeStations:{
                        include:{station: true},
                        orderBy :{ sequenceNumber:'asc'},
                    },
                },
            }
        }
    });
    if(!train)throw new NotFoundError('Train not Found');

    return train;
}
const getAllTrains = async () => {
     return prisma.train.findMany({
          include: {
               seats: { orderBy: { seatNumber: 'asc' } },
               route: {
                    include: {
                         routeStations: {
                              include: { station: true },
                              orderBy: { sequenceNumber: 'asc' },
                         },
                    },
               },
          },
          orderBy: { trainNumber: 'asc' },
     });
};
module.exports={
    createTrain,
    createRoute,
    getTrainById,
    getAllTrains
}