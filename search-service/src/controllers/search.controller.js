const asyncHandler = require("../utils/asyncHandler");
const { BadRequestError } = require("../utils/error");
const searchService = require('../services/search.service');


exports.searchTrains = asyncHandler(async(req, res)=>{
    const {from, to , date} = req.query;

    if(typeof from !== 'string' || !from.trim() || typeof to !== 'string' || !to.trim()){
        throw new BadRequestError('from and to station are required');
    }
    if(date !== undefined){
        const parsedDate = typeof date === 'string'
            ? new Date(`${date}T00:00:00.000Z`)
            : null;
        if(
            typeof date !== 'string' ||
            !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
            Number.isNaN(parsedDate.getTime()) ||
            parsedDate.toISOString().slice(0, 10) !== date
        ){
            throw new BadRequestError('date must be a valid date in YYYY-MM-DD format');
        }
    }

    const results = await searchService.searchTrains(from.trim(), to.trim(), date || null);
    return res.status(200).json({
        success: true,
        data:results
    })
})

exports.autocomplete = asyncHandler(async(req, res)=>{
    const {q} = req.query;
    if(typeof q !== 'string' || q.trim().length < 2){
        throw new BadRequestError('Provide at least 2 characters');
    }

    const suggestions = await searchService.autocomplete(q.trim());
    return res.status(200).json({
        success:true,
        data:suggestions
    })
})