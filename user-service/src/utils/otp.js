const {TooManyRequestsError} = require('../utils/error');
const {config} = require('../config');
const {redis} = require('../config/redis');
const otpGenerator = require('otp-generator'); 
const crypto = require('crypto');

const RATE_MAX = parseInt(config.OTP_RATE_MAX_PER_HOUR || 5, 10);
const HMAC_SECRET = config.OTP_HMAC_SECRET;
const ATTEMPT_MAX = parseInt(config.OTP_MAX_VERIFY_ATTEMPTS || '5', 10);
const OTP_TTL = parseInt(config.OTP_TTL || 300, 10);


function hmacFor(email,otp){
    return crypto.createHmac('sha256', HMAC_SECRET).update(email+ ":"+ otp).digest('hex');
}

async function generateAndStoreOTP(meta) {

    // how many OTPs you can generate for a user in an given hour
    const rateKey = `otp_rate:${meta.email}`;
    const sentCount = parseInt(await redis.get(rateKey) || '0', 10);
    if(sentCount >= RATE_MAX){
        throw new TooManyRequestsError(
            "Too many OTP requests. Please try again later.",
            "OTP_RATE_LIMIT");
    }
    const otp =otpGenerator.generate(6, {
        lowercase:false, 
        upperCaseAlphabets: false, 
        specialChars: false });

        const otpSessionId = crypto.randomUUID();
        const hashed = hmacFor(meta.email,otp)

        await redis.set(`otp:${otpSessionId}`, JSON.stringify({ 
            hashedOtp : hashed,
            meta
        }),'EX', OTP_TTL);
        await redis.incr(rateKey);
        await redis.expire(rateKey, 3600); // expire in 1 hour
        return {otp, otpSessionId};
}

const verifyOtp = async(otp, otpSessionId) => {
    const rawData = await redis.get(`otp:${otpSessionId}`);
    if(!rawData){
        return null;
}
    const {hashedOtp: storedOtp, meta}= JSON.parse(rawData);
    const attemptsKey = `otp:attempts${meta.email}`;
    const attemptCount = parseInt(await redis.get(attemptsKey)||'0',10)
    if(attemptCount >= ATTEMPT_MAX){
        throw new TooManyRequestsError(
            "Too many OTP verification attempts. Please try again later.",
            "OTP_VERIFY_LIMIT");
    }

    const hashedOtp = hmacFor(meta.email, otp);
    if(crypto.timingSafeEqual(
        Buffer.from(storedOtp, 'hex'),
        Buffer.from(hashedOtp, 'hex'))){
            await redis.del(`otp:${otpSessionId}`, attemptsKey, `otp:rate${meta.email}`);
            return meta
        }else{
            await redis.incr(attemptsKey);
            await redis.expire(attemptsKey, 3600); // expire in 1 hour
            return null;
        }

}

module.exports = {
    generateAndStoreOTP,
    verifyOtp
} 