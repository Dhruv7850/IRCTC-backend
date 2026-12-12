const express = require('express');

const {getProfile} = require('../controllers/user.controller');
const { getUserContext } = require('../middlewares/getUserContext.middleware');

const router = express.Router();

router.get("/profile", getUserContext, getProfile);

module.exports = router;
