const jwt = require('jsonwebtoken');
const { config } = require('../config');
const logger = require('../config/logger');
const { UnauthorizedError } = require('../utils/error');

function requiredAuth(req, res, next){
    try{
        let accessToken;

        //1. Try Authorization header (service to service / mobile client)
        const authHeader = req.headers.authorization;
        if (authHeader !== undefined) {
            if (typeof authHeader !== 'string' || !/^Bearer\s+\S+$/i.test(authHeader)) {
                return next(new UnauthorizedError('Invalid Authorization header'));
            }
            accessToken = authHeader.trim().split(/\s+/)[1];
        } else if (req.cookies) {
            // Fall back to the HTTP-only cookie for browser clients.
            accessToken = req.cookies.accessToken;
        }
        if(!accessToken){
            throw new UnauthorizedError('Authorization token missing');
        }

        //verify access token
        const payload = jwt.verify(accessToken, config.JWT_ACCESS_SECRET);
        if(!payload || !payload.id){
            throw new UnauthorizedError('Invalid access token');
        }

        //Attach user info to request for downstream middleware
        req.user = {
            id: payload.id
        };
        //add userId for the proxied requests

        req.headers['x-user-id'] = payload.id.toString();
        logger.debug(`User ${payload.id} authenticated successfully`);
        return next();

    }catch(err){
   if (err.name === 'TokenExpiredError') {
               return next(new UnauthorizedError('Access token expired', 'TOKEN_EXPIRED'));
          }
          if (err.name === 'JsonWebTokenError') {
               return next(new UnauthorizedError('Invalid access token', 'TOKEN_INVALID'));
          }
          return next(err);
    }
}

module.exports = {requiredAuth};