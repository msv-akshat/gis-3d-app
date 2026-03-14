const mongoose = require('mongoose');

const ifcFileSchema = new mongoose.Schema({
    fileFormat: {
        type: String,
        enum: ['IFC', 'REVIT'],
        default: 'IFC',
        index: true,
    },
    fileName: {
        type: String,
        required: true,
        trim: true,
    },
    fileSize: {
        type: Number,
        required: true,
        min: 0,
    },
    uploadedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true,
    },
    uploadDate: {
        type: Date,
        default: Date.now,
    },
    validationStatus: {
        type: String,
        enum: ['uploaded', 'validating', 'validated', 'error'],
        default: 'uploaded',
        index: true,
    },
    approvalStatus: {
        type: String,
        enum: ['approved', 'rejected', 'pending'],
        default: 'pending',
        index: true,
    },
    location: {
        latitude: {
            type: Number,
        },
        longitude: {
            type: Number,
        },
        altitude: {
            type: Number,
        },
    },
    orientation: {
        heading: {
            type: Number,
            default: 0,
        },
        pitch: {
            type: Number,
            default: 0,
        },
        roll: {
            type: Number,
            default: 0,
        },
        scale: {
            type: Number,
            default: 1,
        },
    },
    crs: {
        type: String,
        trim: true,
    },
    units: {
        type: String,
        trim: true,
    },
    filePath: {
        type: String,
        trim: true,
        required: true,
    },
    uploadProgress: {
        type: Number,
        min: 0,
        max: 100,
        default: 100,
    },
    validationProgress: {
        type: Number,
        min: 0,
        max: 100,
        default: 0,
    },
    lastValidationJobId: {
        type: String,
        trim: true,
    },
});

module.exports = mongoose.model('IFCFile', ifcFileSchema);