const { AppError } = require('../utils/error');
const { config } = require('../config');
const logger = require('../config/logger');

module.exports = (err, req, res, next) => {
    if (err instanceof AppError) {
        return res.status(err.statusCode).json({
            status: err.status,
            message: err.message
        });
    }

    console.error('UNHANDLED ERROR;', err);

    if (config.NODE_ENV === 'production') {
        logger.error({
            message: err.message,
            stack: err.stack,
            path: req.path,
            method: req.method,
            body: req.body,
            query: req.query,
        });
    }

    return res.status(500).json({
        status: 'error',
        error: 'SERVER_ERROR',
        message: 'Internal Server Error'
    });
};