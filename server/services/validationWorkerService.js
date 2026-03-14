const path = require('path');
const { Worker } = require('worker_threads');
const IFCFile = require('../models/IFCFile');
const ValidationResult = require('../models/ValidationResult');
const ClashResult = require('../models/ClashResult');
const { syncReportsForFile } = require('./reportService');

const activeJobs = new Map();

async function persistWorkerSuccess({ fileId, result, jobId }) {
    await ValidationResult.findOneAndUpdate(
        { fileId },
        {
            fileId,
            summary: result.summary,
            rules: (result.ruleResults || []).map((rule) => ({
                ruleName: rule.title || rule.ruleId || 'Unnamed rule',
                status: rule.status,
                message: rule.message,
            })),
            ruleResults: result.ruleResults || [],
            spatialIssues: result.spatialIssues || [],
            report: result.report || null,
            elements: result.elements || [],
            siteCoords: result.siteCoords || null,
            disciplineCounts: result.disciplineCounts || {},
            anchorRecommendation: result.anchorRecommendation || null,
            ifcVersion: result.ifcVersion || null,
            revitVersion: result.revitVersion || null,
            fileFormat: result.fileFormat || 'IFC',
            validationScope: result.validationScope || null,
            createdAt: new Date(),
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    await ClashResult.findOneAndUpdate(
        { fileId },
        {
            fileId,
            clashes: result.clashes,
            byPair: result.clashReport?.byPair || [],
            summary: result.clashReport?.summary || null,
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    await syncReportsForFile(fileId, result.reports || []);

    await IFCFile.findByIdAndUpdate(fileId, {
        validationStatus: result.fileStatus || 'validated',
        approvalStatus: result.approvalStatus || 'pending',
        validationProgress: 100,
        lastValidationJobId: jobId,
    });
}

async function persistWorkerFailure({ fileId, errorMessage, jobId, fileFormat = 'IFC' }) {
    await IFCFile.findByIdAndUpdate(fileId, {
        validationStatus: 'error',
        validationProgress: 100,
        lastValidationJobId: jobId,
    });

    await ValidationResult.findOneAndUpdate(
        { fileId },
        {
            fileId,
            summary: {
                totalRules: 1,
                passed: 0,
                failed: 1,
                status: 'FAIL',
                totalElements: 0,
                totalClashes: 0,
            },
            rules: [{
                ruleName: 'Worker execution',
                status: 'FAIL',
                message: errorMessage,
            }],
            ruleResults: [{
                ruleId: 'worker.execution',
                title: 'Worker execution',
                category: 'General',
                status: 'FAIL',
                message: errorMessage,
            }],
            spatialIssues: [],
            report: {
                total: 0,
                passed: 0,
                failed: 0,
                clashes: 0,
                unitsConsistent: false,
                hasCRS: false,
                classSummary: {},
                failedElements: [],
                clashDetails: [],
                ifcVersion: null,
                revitVersion: null,
                fileFormat,
                validationScope: null,
                ruleResults: [],
                spatialIssues: [],
                compliance: {
                    totalRules: 1,
                    passedRules: 0,
                    failedRules: 1,
                    acceptanceCriteriaMet: false,
                },
            },
            createdAt: new Date(),
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
    );
}

function scheduleValidationJob({ file, payload }) {
    const workerPath = path.resolve(__dirname, '..', 'workers', 'validationWorker.js');
    const jobId = `${file._id}-${Date.now()}`;

    console.log(`[WORKER] Scheduling validation: fileId=${file._id} fileName=${file.fileName} jobId=${jobId}`);

    const worker = new Worker(workerPath, {
        workerData: {
            fileId: String(file._id),
            fileName: file.fileName,
            filePath: file.filePath,
            fileSize: file.fileSize,
            payload,
        },
    });

    activeJobs.set(jobId, worker);

    worker.on('message', (message) => {
        Promise.resolve()
            .then(async () => {
                if (message.type === 'progress') {
                    await IFCFile.findByIdAndUpdate(file._id, {
                        validationStatus: 'validating',
                        validationProgress: message.progress,
                        lastValidationJobId: jobId,
                    });
                    return;
                }

                if (message.type === 'completed') {
                    await persistWorkerSuccess({ fileId: file._id, result: message.result, jobId });
                    activeJobs.delete(jobId);
                    return;
                }

                if (message.type === 'failed') {
                    await persistWorkerFailure({ fileId: file._id, errorMessage: message.error, jobId, fileFormat: file.fileFormat || 'IFC' });
                    activeJobs.delete(jobId);
                }
            })
            .catch(async (error) => {
                await persistWorkerFailure({ fileId: file._id, errorMessage: error.message, jobId, fileFormat: file.fileFormat || 'IFC' });
                activeJobs.delete(jobId);
            });
    });

    worker.on('error', async (error) => {
        await persistWorkerFailure({ fileId: file._id, errorMessage: error.message, jobId, fileFormat: file.fileFormat || 'IFC' });
        activeJobs.delete(jobId);
    });

    worker.on('exit', async (code) => {
        if (code !== 0 && activeJobs.has(jobId)) {
            await persistWorkerFailure({
                fileId: file._id,
                errorMessage: `Validation worker exited with code ${code}`,
                jobId,
                fileFormat: file.fileFormat || 'IFC',
            });
            activeJobs.delete(jobId);
        }
    });

    return Promise.resolve({ jobId });
}

module.exports = {
    scheduleValidationJob,
};