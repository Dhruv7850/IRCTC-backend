const {config} = require('../config');
const {redis} = require('../config/redis');
const prisma =require('../config/prisma');
const logger = require('../config/logger');


const getProfile = async(userId)=>{
    logger.info('First checking the user in Redis cache');

    const storedUser = await redis.get(`user:${userId}`);
    if(storedUser){
        logger.info('User found in Redis cache');
        return JSON.parse(storedUser);
    }

    logger.info('User not found in Redis cache, fetching from database');
    const userProfile = await prisma.user.findUnique({
        where: {
            id: userId
        }
    });
    logger.info("Excluding the password field from the user object");
    const {password: _password, ...safeUser} = userProfile;
    logger.info("Storing the user in Redis cache for future requests");
    await redis.set(`user:${userId}`, JSON.stringify(safeUser), 'EX', config.REDIS_USER_TTL);
    return safeUser;
}

module.exports = {
    getProfile
}