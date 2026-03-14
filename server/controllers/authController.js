const bcrypt = require('bcryptjs');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');
const { generateToken } = require('../services/tokenService');

function sanitizeUser(user) {
    return {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
    };
}

const register = catchAsync(async (req, res) => {
    const { name, email, password, role } = req.body;

    console.log('[AUTH] Registration attempt:', { name, email, role: role || 'user' });

    if (!name || !email || !password) {
        throw new ApiError(400, 'Name, email, and password are required');
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
        throw new ApiError(409, 'User with this email already exists');
    }

    const passwordHash = await bcrypt.hash(password, 12);

    let user;
    try {
        user = await User.create({
            name,
            email,
            passwordHash,
            role: role === 'admin' ? 'admin' : 'user',
        });
    } catch (saveErr) {
        console.error('[AUTH] User.create failed:', saveErr.message, saveErr.code);
        throw saveErr;
    }

    const token = generateToken(user);

    console.log(`[AUTH] Registered: ${user.email} id=${user._id} collection=${User.collection.collectionName}`);

    res.status(201).json({
        message: 'User registered successfully',
        token,
        user: sanitizeUser(user),
    });
});

const login = catchAsync(async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        throw new ApiError(400, 'Email and password are required');
    }

    const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
    if (!user) {
        throw new ApiError(401, 'Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
        throw new ApiError(401, 'Invalid email or password');
    }

    const token = generateToken(user);

    console.log(`[AUTH] Login: ${user.email} id=${user._id}`);

    res.status(200).json({
        message: 'Login successful',
        token,
        user: sanitizeUser(user),
    });
});

module.exports = {
    register,
    login,
};