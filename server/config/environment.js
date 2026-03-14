const path = require('path');
const dotenv = require('dotenv');

// Prefer a dedicated backend env file, then fall back to the workspace root env,
// then finally cwd-specific execution to support `node server.js` from /server.
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });
dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env'), override: false });
dotenv.config({ path: path.resolve(process.cwd(), '.env'), override: false });

const DEFAULT_FRONTEND_URLS = [
    'http://localhost:3000',
    'http://localhost:5173',
    'https://gis-3d-app.vercel.app',
];

function parseFrontendUrls(rawValue) {
    const configured = (rawValue || '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);

    return [...new Set([...configured, ...DEFAULT_FRONTEND_URLS])];
}

const environment = {
    port: Number(process.env.PORT || 5000),
    nodeEnv: process.env.NODE_ENV || 'development',
    mongoUri: process.env.MONGODB_URI || '',
    jwtSecret: process.env.JWT_SECRET || '',
    frontendUrls: parseFrontendUrls(process.env.FRONTEND_URL),
    fileUploadPath: process.env.FILE_UPLOAD_PATH || path.resolve(__dirname, '..', 'uploads', 'ifc'),
    reportStoragePath: process.env.REPORT_STORAGE_PATH || path.resolve(__dirname, '..', 'uploads', 'reports'),
    fileRetentionDays: Number(process.env.FILE_RETENTION_DAYS || 7),
};

module.exports = environment;