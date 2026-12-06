const asyncHandler = require("../utils/asyncHandler");
const { BadRequestError, UnauthorizedError } = require("../utils/error");
const authService = require("../services/auth.service");
const { config } = require("../config");
const getDeviceFingerprint = require("../utils/deviceFingerprint");

exports.sendOTP = asyncHandler(async (req, res, next) => {
    const {firstName, lastName, email, password, confirmPassword} = req.body;
    if(!firstName || !lastName || !email || !password || !confirmPassword){
        throw new BadRequestError("All Fields are necessary")
    }
    if(password !== confirmPassword){
        throw new BadRequestError("Passwords do not match")
    }

    const {otpSessionId}= await authService.sendOTP(firstName, lastName, email, password);
    res.cookie("otp_session", otpSessionId, {
        httpOnly: true,
        secure: true,
        sameSite: 'Strict',
        maxAge: config.OTP_TTL * 1000,
    }).status(200).json({
        success: true,
        message:"OTP sent successfully"
    })
})

exports.verifyOTP = asyncHandler(async(req, res)=>{
    const {otp} = req.body;
    const otpSessionId = req.cookies.otp_session;

    if(!otp || !otpSessionId){
        throw new BadRequestError("OTP and OTP session ID are required")
    }

    const user = await authService.verifyOTP(otpSessionId, otp);

    return res.status(200).json({
        success:true,
        message:"User Account created successfully",
        data:user
    })

})

exports.login = asyncHandler(async(req, res)=>{
    const {email, password} = req.body;
    if(!email || !password){
        throw new BadRequestError("Email and Password are required");
    }
    const deviceId = getDeviceFingerprint(req);
    const {accessToken, refreshToken, loggedInUser} = await authService.login(email,password, deviceId);
    res.cookie("accessToken", accessToken,{
        httpOnly:true,
        secure:true,
        sameSite: "strict",
        maxAge: config.ACCESS_TOKEN_EXP * 1000
    })
    res.cookie("refreshToken", refreshToken,{
        httpOnly:true,
        secure:true,
        sameSite: "strict",
        maxAge: config.REFRESH_TOKEN_EXP * 1000
    }).status(200).json({
        success:true,
        message: "Logged in successfully",
        loggedInUser
    })
})

exports.rotateRefreshToken = asyncHandler(async(req, res)=>{
    const refreshToken = req.cookies.refreshToken;

    if(!refreshToken){
        throw new UnauthorizedError("Refresh token is missing", "LOGIN AGAIN")
    }
    const deviceId = getDeviceFingerprint(req);
    const {newAccessToken, newRefreshToken} = await authService.rotateRefreshToken(refreshToken, deviceId);
    res.cookie("accessToken", newAccessToken,{
        httpOnly:true,
        secure: true,
        sameSite: "strict",
        maxAge: config.ACCESS_TOKEN_EXP * 1000
    });
    res.cookie("refreshToken", newRefreshToken,{
        httpOnly:true,
        secure: true,
        sameSite: "strict",
        maxAge: config.REFRESH_TOKEN_EXP * 1000
    }).status(200).json({
        success:true,
        message: "Access and Refresh Token reissued"
    })
})

exports.verifyGoogleToken = asyncHandler(async(req, res)=>{
    const {idToken} = req.body;
    if(!idToken){
        throw new BadRequestError("Google ID Token is Invalid ","INVALID TOKEN");
    }
    const deviceId = getDeviceFingerprint(req);
    const {accessToken, refreshToken, loggedInUser} = await authService.verifyGoogleIdToken(idToken, deviceId);
    res.cookie("accessToken", accessToken,{
        httpOnly:true,
        secure: true,
        sameSite: "strict",
        maxAge: config.ACCESS_TOKEN_EXP * 1000
    }).cookie("refreshToken", refreshToken,{
        httpOnly:true,
        secure: true,
        sameSite: "strict",
        maxAge: config.REFRESH_TOKEN_EXP * 1000
    }).status(200).json({
        success:true,
        message: "Google login successful",
        loggedInUser
    })
})