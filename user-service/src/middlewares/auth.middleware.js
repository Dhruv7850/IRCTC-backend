const { verifyAccessToken } = require("../utils/auth");
const { UnauthorizedError } = require("../utils/error");

function requiredAuth(req, res, next) {
    const authHeader = req.headers.authorization;
    let accessToken;

    if (authHeader) {
        if (!/^Bearer\s+\S+$/i.test(authHeader)) {
            return next(new UnauthorizedError("Authorization token missing"));
        }
        accessToken = authHeader.split(/\s+/)[1];
    } else {
        accessToken = req.cookies?.accessToken;
    }

    if (!accessToken) {
        return next(new UnauthorizedError("Authorization token missing"));
    }

    try {
        const payload = verifyAccessToken(accessToken);

        if (!payload?.id) {
            return next(new UnauthorizedError("Invalid access token"));
        }

        req.user = { id: payload.id };
        return next();
    } catch {
        return next(new UnauthorizedError("Invalid or expired access token"));
    }
}

module.exports = { requiredAuth };