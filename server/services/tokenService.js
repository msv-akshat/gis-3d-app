const jwt = require('jsonwebtoken');
const environment = require('../config/environment');

function generateToken(user) {
    const secret = environment.jwtSecret;

    if (!secret) {
        throw new Error('JWT_SECRET is not configured');
    }

    return jwt.sign(
        {
            sub: user._id.toString(),
            role: user.role,
            email: user.email,
        },
        secret,
        {
            expiresIn: '7d',
        }
    );
}

module.exports = {
    generateToken,
};