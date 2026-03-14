const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');
const environment = require('../config/environment');

const protect = catchAsync(async (req, res, next) => {
    const authHeader = req.headers.authorization || '';

    if (!authHeader.startsWith('Bearer ')) {
        throw new ApiError(401, 'Authorization token is required');
    }

    const token = authHeader.replace('Bearer ', '').trim();
    const secret = environment.jwtSecret;

    if (!secret) {
        throw new ApiError(500, 'JWT secret is not configured');
    }

    let payload;
    try {
        payload = jwt.verify(token, secret);
    } catch (_) {
        throw new ApiError(401, 'Invalid or expired token');
    }

    const user = await User.findById(payload.sub).select('-passwordHash');
    if (!user) {
        throw new ApiError(401, 'Authenticated user was not found');
    }

    req.user = user;
    next();
});

function authorize(...roles) {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return next(new ApiError(403, 'You are not allowed to perform this action'));
        }

        return next();
    };
}

module.exports = {
    protect,
    authorize,
};