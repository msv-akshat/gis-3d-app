const express = require('express');
const path = require('path');
const cors = require('cors');
const mongoose = require('mongoose');
const morgan = require('morgan');
const environment = require('./config/environment');
const connectDatabase = require('./config/database');
const authRoutes = require('./routes/authRoutes');
const fileRoutes = require('./routes/fileRoutes');
const validationRoutes = require('./routes/validationRoutes');
const reportRoutes = require('./routes/reportRoutes');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');
const { uploadsRoot, ensureUploadDirectories } = require('./utils/storagePaths');
const { startCleanupScheduler } = require('./services/cleanupScheduler');

const app = express();
const port = environment.port;

ensureUploadDirectories();

function corsOrigin(origin, callback) {
    if (!origin) {
        callback(null, true);
        return;
    }

    const isLocalhostOrigin = /^https?:\/\/(localhost|127\.0\.0\.1):\d+$/i.test(origin);
    if (environment.nodeEnv !== 'production' && isLocalhostOrigin) {
        callback(null, true);
        return;
    }

    if (environment.frontendUrls.includes(origin)) {
        callback(null, true);
        return;
    }

    callback(new Error(`CORS blocked for origin: ${origin}`));
}

app.use(cors({
    origin: corsOrigin,
    credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));
app.use('/uploads', express.static(path.resolve(uploadsRoot)));

function getDatabaseStatus() {
    return mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
}

app.get('/api/health', (req, res) => {
    const database = getDatabaseStatus();
    const statusCode = database === 'connected' ? 200 : 503;
    res.status(statusCode).json({
        status: database === 'connected' ? 'OK' : 'ERROR',
        database,
    });
});

app.use('/api/auth', authRoutes);
app.use('/api/files', fileRoutes);
app.use('/api/validation', validationRoutes);
app.use('/api/reports', reportRoutes);

app.use(notFound);
app.use(errorHandler);

async function startServer() {
    try {
        console.log('[SERVER] Starting BIM Validation backend...');
        console.log(`[SERVER] Environment: ${environment.nodeEnv}`);
        console.log(`[SERVER] CORS origins: ${environment.frontendUrls.join(', ')}`);
        console.log(`[SERVER] MongoDB URI: ${environment.mongoUri ? '***configured***' : '⚠ MISSING'}`);
        console.log(`[SERVER] JWT Secret: ${environment.jwtSecret ? '***configured***' : '⚠ MISSING'}`);

        await connectDatabase();
        startCleanupScheduler();
        app.listen(port, () => {
            console.log(`[SERVER] Listening on port ${port}`);
        });
    } catch (error) {
        console.error('[SERVER] Failed to start:', error.message);
        process.exit(1);
    }
}

if (require.main === module) {
    startServer();
}

module.exports = {
    app,
    startServer,
};