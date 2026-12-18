const express = require("express");
const { getUserContext } = require("../middlewares/getUserContext");

const router = express.Router();

router.get("/", getUserContext, (req, res) => {
  res.status(501).json({ success: false, message: "Schedule routes are not implemented" });
});

module.exports = router;
