const mongoose = require('mongoose');
const { Schema } = mongoose;

const validationRuleSchema = new mongoose.Schema({
    ruleName: {
        type: String,
        required: true,
        trim: true,
    },
    status: {
        type: String,
        enum: ['PASS', 'FAIL'],
        required: true,
    },
    message: {
        type: String,
        required: true,
        trim: true,
    },
}, { _id: false });

const validationResultSchema = new mongoose.Schema({
    fileId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'IFCFile',
        required: true,
        unique: true,
        index: true,
    },
    summary: {
        totalRules: {
            type: Number,
            required: true,
            min: 0,
        },
        passed: {
            type: Number,
            required: true,
            min: 0,
        },
        failed: {
            type: Number,
            required: true,
            min: 0,
        },
        status: {
            type: String,
            enum: ['PASS', 'FAIL'],
            default: 'FAIL',
        },
        totalElements: {
            type: Number,
            default: 0,
            min: 0,
        },
        totalClashes: {
            type: Number,
            default: 0,
            min: 0,
        },
    },
    rules: {
        type: [validationRuleSchema],
        default: [],
    },
    ruleResults: {
        type: [Schema.Types.Mixed],
        default: [],
    },
    spatialIssues: {
        type: [Schema.Types.Mixed],
        default: [],
    },
    report: {
        type: Schema.Types.Mixed,
        default: null,
    },
    elements: {
        type: [Schema.Types.Mixed],
        default: [],
    },
    siteCoords: {
        type: Schema.Types.Mixed,
        default: null,
    },
    disciplineCounts: {
        type: Schema.Types.Mixed,
        default: {},
    },
    anchorRecommendation: {
        type: Schema.Types.Mixed,
        default: null,
    },
    ifcVersion: {
        type: String,
        trim: true,
    },
    revitVersion: {
        type: String,
        trim: true,
    },
    fileFormat: {
        type: String,
        enum: ['IFC', 'REVIT'],
        default: 'IFC',
        index: true,
    },
    validationScope: {
        type: Schema.Types.Mixed,
        default: null,
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
});

module.exports = mongoose.model('ValidationResult', validationResultSchema);