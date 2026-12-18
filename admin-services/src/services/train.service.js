const { includes } = require("zod");
const logger = require("../config/logger");
const prisma = require("../config/prisma");
const { ConflictError, BadRequestError } = require("../utils/error");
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

module.exports={
    createTrain
}