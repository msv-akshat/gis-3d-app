const IFCFile = require('../models/IFCFile');
const ValidationResult = require('../models/ValidationResult');
const ClashResult = require('../models/ClashResult');
const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');
const { scheduleValidationJob } = require('../services/validationWorkerService');

function canAccessFile(user, file) {
    if (user.role === 'admin') return true;
    return file.uploadedBy.toString() === user._id.toString();
}

const runValidation = catchAsync(async (req, res) => {
    const { fileId, placement, ruleConfig } = req.body;

    if (!fileId) {
        throw new ApiError(400, 'fileId is required');
    }

    const file = await IFCFile.findById(fileId);
    if (!file) {
        throw new ApiError(404, 'BIM file not found');
    }

    if (!canAccessFile(req.user, file)) {
        throw new ApiError(403, 'You are not allowed to validate this file');
    }

    if (file.validationStatus === 'validating') {
        throw new ApiError(409, 'Validation is already running for this file');
    }

    file.validationStatus = 'validating';
    file.validationProgress = 0;
    await file.save();

    const job = await scheduleValidationJob({
        file,
        payload: {
            placement,
            ruleConfig,
        },
    });

    console.log(`[VALIDATION] Started: fileId=${fileId} jobId=${job.jobId} by=${req.user._id}`);

    res.status(202).json({
        message: 'Validation job scheduled',
        fileId,
        jobId: job.jobId,
        validationStatus: 'validating',
    });
});

const getValidationByFileId = catchAsync(async (req, res) => {
    const file = await IFCFile.findById(req.params.fileId);
    if (!file) {
        throw new ApiError(404, 'BIM file not found');
    }

    if (!canAccessFile(req.user, file)) {
        throw new ApiError(403, 'You are not allowed to access validation for this file');
    }

    const [validationResult, clashResult] = await Promise.all([
        ValidationResult.findOne({ fileId: req.params.fileId }),
        ClashResult.findOne({ fileId: req.params.fileId }),
    ]);

    console.log(`[VALIDATION] Results fetched: fileId=${req.params.fileId} status=${file.validationStatus} hasValidation=${!!validationResult} hasClash=${!!clashResult}`);

    res.status(200).json({
        progress: {
            upload: file.uploadProgress,
            validation: file.validationProgress,
        },
        validationResult: validationResult || null,
        clashResult: clashResult || null,
    });
});

module.exports = {
    runValidation,
    getValidationByFileId,
};