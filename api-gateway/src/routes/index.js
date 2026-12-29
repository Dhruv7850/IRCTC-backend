const express = require('express');
const { requiredAuth } = require('../middlewares/auth.middleware');
const { endpointRateLimit } = require('../middlewares/rateLimiting.middleware');
const { createProxy } = require('../services/proxy');
const { config } = require('../config');


const router = express.Router();

const userServiceProxy = createProxy('userService', config.SERVICES.USER_SERVICE_URL);
const adminServiceProxy = createProxy('adminService', config.SERVICES.ADMIN_SERVICE_URL);
const searchServiceProxy = createProxy('searchService', config.SERVICES.SEARCH_SERVICE_URL);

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

router.get(
    '/search/trains',
    endpointRateLimit(60, 60000, 'GET:/search/trains'),
    searchServiceProxy
)

router.get(
    '/search/autocomplete',
    endpointRateLimit(120, 60000, 'GET:/search/autocomplete'),
    searchServiceProxy
)

router.post(
    '/admins/stations/station',
    requiredAuth,
    adminServiceProxy
)

router.post(
    '/admins/schedules/schedule',
    requiredAuth,
    adminServiceProxy
)

router.get(
    '/admins/schedules/schedule',
    requiredAuth,
    adminServiceProxy
)

router.patch(
    '/admins/schedules/schedule/:scheduleId/cancel',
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

router.get(
    '/admin/trains',
    requiredAuth,
    adminServiceProxy
)

router.get(
    '/admin/trains/train/:trainId',
    requiredAuth,
    adminServiceProxy
)

router.post(
    '/trains/route',
    requiredAuth,
    adminServiceProxy
)

router.post(
    '/admin/trains/route',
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