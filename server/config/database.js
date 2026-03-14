const mongoose = require('mongoose');
const environment = require('./environment');

async function connectDatabase() {
    const mongoUri = environment.mongoUri;

    if (!mongoUri) {
        throw new Error('MONGODB_URI is not defined in environment variables');
    }

    mongoose.connection.on('connected', () => {
        const { host, port, name } = mongoose.connection;
        console.log(`[DB] MongoDB connected → host=${host} port=${port} db=${name}`);
    });

    mongoose.connection.on('error', (error) => {
        console.error('[DB] MongoDB connection error:', error.message);
    });

    mongoose.connection.on('disconnected', () => {
        console.warn('[DB] MongoDB disconnected');
    });

    await mongoose.connect(mongoUri, {
        dbName: 'bim_validation_system',
        serverSelectionTimeoutMS: 10000,
        autoIndex: true,
    });

    console.log('[DB] Mongoose readyState:', mongoose.connection.readyState);
}

module.exports = connectDatabase;