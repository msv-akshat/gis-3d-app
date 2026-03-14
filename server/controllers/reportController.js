const IFCFile = require('../models/IFCFile');
const Report = require('../models/Report');
const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');

function canAccessFile(user, file) {
    if (user.role === 'admin') return true;
    return file.uploadedBy.toString() === user._id.toString();
}

const getReportsByFileId = catchAsync(async (req, res) => {
    const file = await IFCFile.findById(req.params.fileId);
    if (!file) {
        throw new ApiError(404, 'BIM file not found');
    }

    if (!canAccessFile(req.user, file)) {
        throw new ApiError(403, 'You are not allowed to access reports for this file');
    }

    const reports = await Report.find({ fileId: req.params.fileId }).sort({ generatedAt: -1 });

    res.status(200).json({
        fileId: req.params.fileId,
        count: reports.length,
        reports,
    });
});

module.exports = {
    getReportsByFileId,
};