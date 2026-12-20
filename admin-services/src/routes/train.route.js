const express = require("express");
const { getUserContext } = require("../middlewares/getUserContext");
const { createTrain, createRoute, getTrainById } = require("../controllers/train.controller");

const router = express.Router();

router.get("/", getUserContext, (req, res) => {
  res.status(501).json({ success: false, message: "Train routes are not implemented" });
});

router.post("/train", getUserContext, createTrain)
router.post("/route", getUserContext, createRoute)
router.get("/train/:trainId", getUserContext, getTrainById)
module.exports = router;
