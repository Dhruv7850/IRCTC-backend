const asyncHandler = require("../utils/asyncHandler");
const { BadRequestError } = require("../utils/error");
const scheduleService = require("../services/schedule.service")


exports.createSchedule = asyncHandler(async(req, res)=>{
    const {trainId, departureDate}= req.body;

    if(!trainId || !departureDate){
        throw new BadRequestError("Train Id and Departure date are required");
    }

    const schedule = await scheduleService.createSchedule({trainId, departureDate});

    return res.status(201).json({
        success: true,
        message: "Train Schedule created Successfully",
        data: schedule
    })
})

exports.getAllSchedules = asyncHandler(async(req, res)=>{
    const {status, date} = req.query;
    const parsedDate = date && new Date(`${date}T00:00:00.000Z`);

    if(status && !["ACTIVE", "CANCELLED"].includes(status)){
        throw new BadRequestError("Status must be ACTIVE or CANCELLED");
    }
    if(date && (
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        Number.isNaN(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== date
    )){
        throw new BadRequestError("Date must use YYYY-MM-DD format");
    }

    const schedules = await scheduleService.getAllSchedules(req.query);
    return res.status(200).json({
        success: true,
        data: schedules
    });
})

exports.cancelSchedule = asyncHandler(async(req, res)=>{
    const {scheduleId} = req.params;
    if(!scheduleId){
        throw new BadRequestError("Schedule id is required");
    }

    const schedule = await scheduleService.cancelSchedule(scheduleId);
    return res.status(200).json({
        success: true,
        message: "Schedule cancelled successfully",
        data: schedule
    });
})