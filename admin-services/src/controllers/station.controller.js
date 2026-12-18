const asyncHandler = require("../utils/asyncHandler");
const { BadRequestError } = require("../utils/error");
const stationService = require("../services/station.service");

exports.createStation = asyncHandler(async(req, res)=>{
    const {name, code , city, state} = req.body;

    if(!name || !code || !city || !state){
        throw new BadRequestError("StationCode, StationName, City and State are required");
    }

    const station = await stationService.createStation({
        code: code.toUpperCase(),
        name,
        state,
        city
    })

    return res.status(201).json({
        success: true,
        message: "Station Added Successfully",
        data: station
    })
})