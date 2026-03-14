const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema({
    fileId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'IFCFile',
        required: true,
        index: true,
    },
    reportType: {
        type: String,
        required: true,
        trim: true,
    },
    downloadUrl: {
        type: String,
        required: true,
        trim: true,
    },
    generatedAt: {
        type: Date,
        default: Date.now,
    },
});

module.exports = mongoose.model('Report', reportSchema);