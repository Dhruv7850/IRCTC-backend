const express = require('express');
const {requiredAuth} = require('../middlewares/auth.middleware');
const {getProfile} = require('../controllers/user.controller');

const router = express.Router();

router.get("/get-profile", requiredAuth, getProfile);

module.exports = router;
