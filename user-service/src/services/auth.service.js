const bcrypt = require('bcryptjs');
const { BadRequestError, ConflictError, ForbiddenError } = require("../utils/error");
const { generateAndStoreOTP, verifyOtp } = require("../utils/otp");
const { sendOtpEmail, verifyOtpEmail } = require("../utils/email");
const notificationProducer = require('../kafka/producer/notification.producer')
const prisma = require("../config/prisma");
const logger = require('../config/logger');
const { generateRefreshToken, generateAccessToken, verifyRefreshToken } = require('../utils/auth');
const jwt =  require("jsonwebtoken");
const {redis} = require('../config/redis');
const { config } = require('../config');
const { OAuth2Client } = require('google-auth-library');
const client = new OAuth2Client(config.GOOGLE_CLIENT_ID);

const getSeconds = (duration) => {
    if (typeof duration === 'number') return duration;
    const rawDuration = String(duration);
    if (/^\d+$/.test(rawDuration)) return Number(rawDuration);
    const match = /^(\d+)([smhd])$/.exec(rawDuration);
    if (!match) throw new Error(`Invalid Redis expiration duration: ${duration}`);
    const value = Number(match[1]);
    const multipliers = { s: 1, m: 60, h: 3600, d: 86400 };
    return value * multipliers[match[2]];
};

const sendOTP = async(firstName, lastName, email, password) => {
    const existingUser = await prisma.user.findUnique({
        where: { email }
    });

    if(existingUser){
        throw new ConflictError("User with this email already exists");
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const meta = {firstName, lastName, email, hashedPassword};
    const {otp, otpSessionId} = await generateAndStoreOTP(meta);
    await notificationProducer.sendOtpEmail(email, otp, (config.OTP_TTL)/60);
    logger.info("OTP email queued for :${email}");
    return {otpSessionId};
}

const verifyOTP = async(otpSessionId, otp) => {
    const meta = await verifyOtp(otp, otpSessionId);
    if(!meta){
        throw new BadRequestError("Invalid or expired OTP","OTP_INVALID");
    }
    const user = await prisma.user.create({
        data: {
            firstName: meta.firstName,
            lastName: meta.lastName,
            email: meta.email,
            password: meta.hashedPassword,
            emailVerified: true
        }
    });
    await notificationProducer.sendWelcomeEmail(meta.email, meta.firstName);
    return user;
}

const login = async(email, password, deviceId) =>{
    const existingUser = await prisma.user.findUnique({
        where:{email}
    })
    if(!existingUser){
        throw new BadRequestError("Email not found");
    }

    const doesPasswordMatch = await bcrypt.compare(password, existingUser.password);
    if(!doesPasswordMatch){
        throw new BadRequestError("Incorrect Password");
    }
    const accessToken = generateAccessToken(existingUser.id);
    const refreshToken = generateRefreshToken(existingUser.id);

    const {jti} = jwt.decode(refreshToken);
    await redis.set(`refresh:${existingUser.id}:${deviceId}`, jti, 'EX', getSeconds(config.REFRESH_TOKEN_EXP));

    const {password: _password, ...safeUser} = existingUser;
    await redis.set(`user:${existingUser.id}`, JSON.stringify(safeUser), 'EX', config.REDIS_USER_TTL);

    return {accessToken, refreshToken, loggedInUser: safeUser};
}

const rotateRefreshToken = async(refreshToken, deviceId)=>{
    const payload = verifyRefreshToken(refreshToken);
    const{id: userId, jti} = payload;
    const storedJti = await redis.get(`refresh:${userId}:${deviceId}`);
    if(!storedJti){
        throw new ForbiddenError("Session Expired", "LOGIN AGAIN");
    }
    if(storedJti !== jti){
        await redis.del(`refresh:${userId}:${deviceId}`)
        throw new ForbiddenError("Refresh Token reused", "PLEASE LOGIN AGAIN");
    }
    const newAccessToken = generateAccessToken(payload.id);
    const newRefreshToken = generateRefreshToken(payload.id);
    const {jti: newJti}= jwt.decode(newRefreshToken);
    await redis.set(`refresh:${payload.id}:${deviceId}`, newJti, 'EX', getSeconds(config.REFRESH_TOKEN_EXP));
    return {newAccessToken, newRefreshToken};
}

const verifyGoogleIdToken = async(idToken, deviceId)=>{
    const ticket = await client.verifyIdToken({
        idToken,
        audience: config.GOOGLE_CLIENT_ID
    });
   const payload = ticket.getPayload();

   if(!payload.sub || !payload.email){
    throw new BadRequestError("Invalid Google ID Token", "INVALID_TOKEN");
   }
   const googleUser ={
    provider : payload.iss,
    providerId: payload.sub,
    email: payload.email,
    firstName: payload.given_name,
    lastName: payload.family_name,
    emailVerified: payload.email_verified || false,
   }

   const user = await prisma.$transaction(async(tx)=>{
    let googleAuth = await tx.authProvider.findUnique({
        where: {
            provider_providerID:{
                provider: googleUser.provider,
                providerId: googleUser.providerId
            }
        },
        include: {user: true}
    })
    if(googleAuth){
        return googleAuth.user;
    }
    let existingUser = await tx.user.findUnique({
        where: {email: googleUser.email}
    })
    if(existingUser){
        await tx.authProvider.create({
            data: {
                provider: googleUser.provider,
                providerId: googleUser.providerId,
                userId: existingUser.id
            }
        })
        return existingUser;
    }
    return await tx.user.create({
        data: {
            email : googleUser.email,
            firstName: googleUser.firstName,
            lastName: googleUser.lastName, 
            emailVerified: googleUser.emailVerified,
            AuthProviders:{
                create:{
                    provider: googleUser.provider,
                    providerId : googleUser.providerId
                }
            }
        }
    })
   })
   const accessToken = generateAccessToken(user.id);
   const refreshToken = generateRefreshToken(user.id);
   const {jti} = jwt.decode(refreshToken);
    await redis.set(`refresh:${user.id}:${deviceId}`, jti, 'EX', getSeconds(config.REFRESH_TOKEN_EXP));

    const {password: _password, ...safeUser} = user;
    await redis.set(`user:${user.id}`, JSON.stringify(safeUser), 'EX', config.REDIS_USER_TTL);
   return {accessToken, refreshToken, loggedInUser: safeUser};

}
module.exports = {
    sendOTP,
    verifyOTP,
    login,
    rotateRefreshToken,
    verifyGoogleIdToken
}