const fs = require('fs/promises');
const path = require('path');
const IFCFile = require('../models/IFCFile');
const ValidationResult = require('../models/ValidationResult');
const ClashResult = require('../models/ClashResult');
const Report = require('../models/Report');
const environment = require('../config/environment');

const CLEANUP_INTERVAL_MS = 12 * 60 * 60 * 1000;

async function removePublicUpload(publicPath) {
    if (!publicPath || !publicPath.startsWith('/uploads/')) return;
    const absolutePath = path.resolve(__dirname, '..', publicPath.replace('/uploads/', 'uploads/'));
    try {
        await fs.unlink(absolutePath);
    } catch (_) {
        // Ignore missing files on ephemeral disks.
    }
}

async function cleanupExpiredFiles() {
    const cutoff = new Date(Date.now() - environment.fileRetentionDays * 24 * 60 * 60 * 1000);
    const expiredFiles = await IFCFile.find({ uploadDate: { $lt: cutoff } });

    if (expiredFiles.length === 0) return;

    console.log(`[CLEANUP] Removing ${expiredFiles.length} expired files (retention: ${environment.fileRetentionDays}d)`);

    for (const file of expiredFiles) {
        await removePublicUpload(file.filePath);

        const reports = await Report.find({ fileId: file._id });
        for (const report of reports) {
            await removePublicUpload(report.downloadUrl);
        }

        await Promise.all([
            Report.deleteMany({ fileId: file._id }),
            ValidationResult.deleteOne({ fileId: file._id }),
            ClashResult.deleteOne({ fileId: file._id }),
            IFCFile.deleteOne({ _id: file._id }),
        ]);
    }

    console.log(`[CLEANUP] Done. Removed ${expiredFiles.length} expired file records.`);
}

function startCleanupScheduler() {
    // Run once on startup after a short delay
    setTimeout(() => {
        cleanupExpiredFiles().catch((error) => {
            console.error('[CLEANUP] Initial cleanup failed:', error.message);
        });
    }, 30_000);

    setInterval(() => {
        cleanupExpiredFiles().catch((error) => {
            console.error('[CLEANUP] Scheduled cleanup failed:', error.message);
        });
    }, CLEANUP_INTERVAL_MS).unref();

    console.log(`[CLEANUP] Scheduler active — interval=${CLEANUP_INTERVAL_MS / 3600000}h retention=${environment.fileRetentionDays}d`);
}

module.exports = {
    cleanupExpiredFiles,
    startCleanupScheduler,
};