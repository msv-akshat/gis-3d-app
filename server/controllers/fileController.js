const path = require('path');
const fs = require('fs');
const IFCFile = require('../models/IFCFile');
const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');
const { toPublicUploadPath, uploadsRoot } = require('../utils/storagePaths');

function detectFileFormat(fileName) {
    const ext = path.extname(fileName || '').toLowerCase();
    if (ext === '.rvt') return 'REVIT';
    return 'IFC';
}

function parseOptionalNumber(value) {
    if (value === undefined || value === null || value === '') {
        return undefined;
    }

    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
}

function canAccessFile(user, file) {
    if (user.role === 'admin') return true;
    return file.uploadedBy.toString() === user._id.toString();
}

const uploadFile = catchAsync(async (req, res) => {
    const fileName = req.file?.originalname || req.body.fileName;
    const fileSize = req.file?.size || Number(req.body.fileSize || 0);

    if (!fileName) {
        throw new ApiError(400, 'BIM file is required');
    }

    const latitude = parseOptionalNumber(req.body.latitude);
    const longitude = parseOptionalNumber(req.body.longitude);
    const altitude = parseOptionalNumber(req.body.altitude);
    const heading = parseOptionalNumber(req.body.heading);
    const pitch = parseOptionalNumber(req.body.pitch);
    const roll = parseOptionalNumber(req.body.roll);
    const scale = parseOptionalNumber(req.body.scale);

    const payload = {
        fileFormat: detectFileFormat(fileName),
        fileName,
        fileSize,
        uploadedBy: req.user._id,
        validationStatus: req.body.validationStatus || req.body.status || 'uploaded',
        approvalStatus: req.body.approvalStatus || 'pending',
        crs: req.body.crs || undefined,
        units: req.body.units || undefined,
        filePath: req.file?.path ? toPublicUploadPath(req.file.path) : undefined,
        uploadProgress: 100,
        validationProgress: 0,
    };

    if (latitude !== undefined || longitude !== undefined || altitude !== undefined) {
        payload.location = {
            latitude,
            longitude,
            altitude,
        };
    }

    payload.orientation = {
        heading: heading !== undefined ? heading : 0,
        pitch: pitch !== undefined ? pitch : 0,
        roll: roll !== undefined ? roll : 0,
        scale: scale !== undefined ? scale : 1,
    };

    const ifcFile = await IFCFile.create(payload);
    const populated = await IFCFile.findById(ifcFile._id).populate('uploadedBy', 'name email role');

    console.log(`[FILE] Uploaded: ${ifcFile.fileName} size=${ifcFile.fileSize} by=${req.user._id} id=${ifcFile._id}`);

    res.status(201).json({
        message: 'BIM file metadata stored successfully',
        progress: {
            upload: 100,
            validation: 0,
        },
        file: populated,
    });
});

const getFiles = catchAsync(async (req, res) => {
    const query = req.user.role === 'admin' ? {} : { uploadedBy: req.user._id };

    const files = await IFCFile.find(query)
        .populate('uploadedBy', 'name email role')
        .sort({ uploadDate: -1 });

    res.status(200).json({
        count: files.length,
        files,
    });
});

const getFileById = catchAsync(async (req, res) => {
    const file = await IFCFile.findById(req.params.id).populate('uploadedBy', 'name email role');

    if (!file) {
        throw new ApiError(404, 'BIM file not found');
    }

    if (!canAccessFile(req.user, file)) {
        throw new ApiError(403, 'You are not allowed to access this file');
    }

    res.status(200).json({ file });
});

const getFileProgress = catchAsync(async (req, res) => {
    const file = await IFCFile.findById(req.params.id);

    if (!file) {
        throw new ApiError(404, 'BIM file not found');
    }

    if (!canAccessFile(req.user, file)) {
        throw new ApiError(403, 'You are not allowed to access this file progress');
    }

    res.status(200).json({
        fileId: file._id,
        validationStatus: file.validationStatus,
        approvalStatus: file.approvalStatus,
        progress: {
            upload: file.uploadProgress,
            validation: file.validationProgress,
        },
        lastValidationJobId: file.lastValidationJobId || null,
    });
});

const downloadFile = catchAsync(async (req, res) => {
    const file = await IFCFile.findById(req.params.id);

    if (!file) {
        throw new ApiError(404, 'BIM file not found');
    }

    if (!canAccessFile(req.user, file)) {
        throw new ApiError(403, 'You are not allowed to download this file');
    }

    const relativePath = file.filePath.replace(/^\/uploads\//, '');
    const absolutePath = path.resolve(uploadsRoot, relativePath);

    if (!absolutePath.startsWith(uploadsRoot) || !fs.existsSync(absolutePath)) {
        throw new ApiError(404, 'File not found on disk');
    }

    console.log(`[FILE] Download: ${file.fileName} id=${file._id} by=${req.user._id}`);

    res.setHeader('Content-Disposition', `attachment; filename="${file.fileName}"`);
    res.setHeader('Content-Type', 'application/octet-stream');
    fs.createReadStream(absolutePath).pipe(res);
});

const deleteFile = catchAsync(async (req, res) => {
    const file = await IFCFile.findById(req.params.id);

    if (!file) {
        throw new ApiError(404, 'BIM file not found');
    }

    if (!canAccessFile(req.user, file)) {
        throw new ApiError(403, 'You are not allowed to delete this file');
    }

    // Remove physical file from disk
    if (file.filePath) {
        const relativePath = file.filePath.replace(/^\/uploads\//, '');
        const absolutePath = path.resolve(uploadsRoot, relativePath);
        if (absolutePath.startsWith(uploadsRoot) && fs.existsSync(absolutePath)) {
            fs.unlinkSync(absolutePath);
        }
    }

    // Remove related validation results, clash results, and reports
    const Report = require('../models/Report');
    const ValidationResult = require('../models/ValidationResult');
    const ClashResult = require('../models/ClashResult');

    const reports = await Report.find({ fileId: file._id });
    for (const report of reports) {
        if (report.downloadUrl) {
            const relPath = report.downloadUrl.replace(/^\/uploads\//, '');
            const absPath = path.resolve(uploadsRoot, relPath);
            if (absPath.startsWith(uploadsRoot) && fs.existsSync(absPath)) {
                fs.unlinkSync(absPath);
            }
        }
    }

    await Promise.all([
        Report.deleteMany({ fileId: file._id }),
        ValidationResult.deleteOne({ fileId: file._id }),
        ClashResult.deleteOne({ fileId: file._id }),
        IFCFile.deleteOne({ _id: file._id }),
    ]);

    console.log(`[FILE] Deleted: ${file.fileName} id=${file._id} by=${req.user._id}`);

    res.status(200).json({
        message: 'File deleted successfully',
        fileId: file._id,
    });
});

const updateFilePlacement = catchAsync(async (req, res) => {
    const file = await IFCFile.findById(req.params.id);

    if (!file) {
        throw new ApiError(404, 'BIM file not found');
    }

    if (!canAccessFile(req.user, file)) {
        throw new ApiError(403, 'You are not allowed to update this file');
    }

    const { latitude, longitude, altitude, heading, pitch, roll, scale } = req.body;

    if (!file.location) file.location = {};
    if (!file.orientation) file.orientation = { heading: 0, pitch: 0, roll: 0, scale: 1 };

    if (latitude !== undefined) file.location.latitude = parseOptionalNumber(latitude);
    if (longitude !== undefined) file.location.longitude = parseOptionalNumber(longitude);
    if (altitude !== undefined) file.location.altitude = parseOptionalNumber(altitude);

    if (heading !== undefined) file.orientation.heading = parseOptionalNumber(heading);
    if (pitch !== undefined) file.orientation.pitch = parseOptionalNumber(pitch);
    if (roll !== undefined) file.orientation.roll = parseOptionalNumber(roll);
    if (scale !== undefined) file.orientation.scale = parseOptionalNumber(scale);

    await file.save();

    res.status(200).json({
        message: 'File placement updated successfully',
        file,
    });
});

module.exports = {
    uploadFile,
    getFiles,
    getFileById,
    getFileProgress,
    downloadFile,
    deleteFile,
    updateFilePlacement,
};