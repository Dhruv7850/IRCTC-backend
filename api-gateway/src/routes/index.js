const express = require('express');
const { requiredAuth } = require('../middlewares/auth.middleware');
const { endpointRateLimit } = require('../middlewares/rateLimiting.middleware');
const { createProxy } = require('../services/proxy');
const { config } = require('../config');


const router = express.Router();

const userServiceProxy = createProxy('userService', config.SERVICES.USER_SERVICE_URL);
const adminServiceProxy = createProxy('adminService', config.SERVICES.ADMIN_SERVICE_URL);

router.post(
    '/users/auth/login',
    endpointRateLimit(10, 900000), //10 request per 15 mins
    userServiceProxy
)

//private auth
router.get(
    '/users/user/profile',
    requiredAuth,
    userServiceProxy
)

router.post(
    '/admins/stations/station',
    requiredAuth,
    adminServiceProxy
)

router.post(
    '/trains/train',
    requiredAuth,
    adminServiceProxy
)

router.post(
    '/admin/station',
    requiredAuth,
    adminServiceProxy
)

router.post(
    '/admin/train',
    requiredAuth,
    adminServiceProxy
)

//Gateway health
router.get('/gateway/health', (req, res)=>{
    res.status(200).json({
        success: true,
        message:"API gateway is healthy",
        timestamp: new Date().toString()
    })
})

module.exports = router;