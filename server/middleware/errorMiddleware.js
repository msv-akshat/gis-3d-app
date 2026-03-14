const ApiError = require('../utils/ApiError');

function notFound(req, res, next) {
    next(new ApiError(404, `Route not found: ${req.originalUrl}`));
}

function errorHandler(error, req, res, next) {
    const statusCode = error.statusCode || 500;

    if (error.name === 'MulterError') {
        return res.status(400).json({
            message: error.message,
            details: error.code,
        });
    }

    if (error.code === 11000) {
        return res.status(409).json({
            message: 'A record with this unique value already exists',
            details: error.keyValue,
        });
    }

    if (error.name === 'ValidationError') {
        return res.status(400).json({
            message: 'Validation failed',
            details: Object.values(error.errors).map((item) => item.message),
        });
    }

    return res.status(statusCode).json({
        message: error.message || 'Internal server error',
        details: error.details || null,
        stack: process.env.NODE_ENV === 'production' ? undefined : error.stack,
    });
}

module.exports = {
    notFound,
    errorHandler,
};