const mongoose = require('mongoose');
const { Schema } = mongoose;

const clashSchema = new mongoose.Schema({
    objectA: {
        type: String,
        required: true,
        trim: true,
    },
    objectB: {
        type: String,
        required: true,
        trim: true,
    },
    type: {
        type: String,
        required: true,
        trim: true,
    },
    severity: {
        type: String,
        required: true,
        trim: true,
    },
}, { _id: false });

const clashResultSchema = new mongoose.Schema({
    fileId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'IFCFile',
        required: true,
        unique: true,
        index: true,
    },
    clashes: {
        type: [clashSchema],
        default: [],
    },
    byPair: {
        type: [Schema.Types.Mixed],
        default: [],
    },
    summary: {
        type: Schema.Types.Mixed,
        default: null,
    },
}, {
    timestamps: true,
});

module.exports = mongoose.model('ClashResult', clashResultSchema);