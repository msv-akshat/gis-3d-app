const fs = require('fs/promises');
const path = require('path');
const Report = require('../models/Report');
const { reportsUploadsDir, ensureUploadDirectories, toPublicUploadPath } = require('../utils/storagePaths');

function sanitizeReportName(fileId, reportType, extension) {
    const safeType = (reportType || 'report').replace(/[^a-zA-Z0-9-_]+/g, '-').toLowerCase();
    return `${fileId}-${safeType}-${Date.now()}.${extension}`;
}

function resolveExtension(reportType) {
    if (reportType === 'excel') return 'xlsx';
    if (reportType === 'json') return 'json';
    return 'html';
}

async function syncReportsForFile(fileId, reports = []) {
    if (!Array.isArray(reports) || reports.length === 0) {
        return [];
    }

    ensureUploadDirectories();

    const persistedReports = [];
    for (const report of reports) {
        if (!report.reportType) continue;

        let downloadUrl = report.downloadUrl;
        if (!downloadUrl && typeof report.content === 'string') {
            const extension = resolveExtension(report.reportType);
            const fileName = sanitizeReportName(fileId, report.reportType, extension);
            const absolutePath = path.join(reportsUploadsDir, fileName);
            await fs.writeFile(absolutePath, report.content, 'utf-8');
            downloadUrl = toPublicUploadPath(absolutePath);
        }

        if (!downloadUrl) continue;
        persistedReports.push({
            reportType: report.reportType,
            downloadUrl,
            generatedAt: report.generatedAt ? new Date(report.generatedAt) : new Date(),
        });
    }

    const operations = persistedReports
        .map((report) => ({
            updateOne: {
                filter: {
                    fileId,
                    reportType: report.reportType,
                },
                update: {
                    $set: {
                        downloadUrl: report.downloadUrl,
                        generatedAt: report.generatedAt ? new Date(report.generatedAt) : new Date(),
                    },
                },
                upsert: true,
            },
        }));

    if (operations.length === 0) {
        return [];
    }

    await Report.bulkWrite(operations);
    return Report.find({ fileId }).sort({ generatedAt: -1 });
}

module.exports = {
    syncReportsForFile,
};