const express = require("express");
const { getUserContext } = require("../middlewares/getUserContext");
const { createTrain, createRoute, getTrainById, getAllTrains } = require("../controllers/train.controller");

const router = express.Router();

router.get("/", getUserContext, getAllTrains);

router.post("/train", getUserContext, createTrain)
router.post("/route", getUserContext, createRoute)
router.get("/train/:trainId", getUserContext, getTrainById)
module.exports = router;
