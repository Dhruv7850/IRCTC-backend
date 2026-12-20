const express = require("express");
const { getUserContext } = require("../middlewares/getUserContext");
const {createSchedule, getAllSchedules, cancelSchedule} = require("../controllers/schedule.controller")
const router = express.Router();

router.get("/schedule", getUserContext, getAllSchedules);
router.post("/schedule", getUserContext, createSchedule);
router.patch("/schedule/:scheduleId/cancel", getUserContext, cancelSchedule);

module.exports = router;
