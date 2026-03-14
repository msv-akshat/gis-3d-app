const multer = require('multer');
const path = require('path');
const { ifcUploadsDir, ensureUploadDirectories } = require('../utils/storagePaths');

const SUPPORTED_UPLOAD_EXTENSIONS = new Set(['.ifc', '.rvt']);

ensureUploadDirectories();

function sanitizeBaseName(fileName) {
    return path.basename(fileName, path.extname(fileName))
        .replace(/[^a-zA-Z0-9-_]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
        .toLowerCase() || 'ifc-file';
}

const upload = multer({
    storage: multer.diskStorage({
        destination: (req, file, callback) => {
            ensureUploadDirectories();
            callback(null, ifcUploadsDir);
        },
        filename: (req, file, callback) => {
            const ext = path.extname(file.originalname)?.toLowerCase() || '.ifc';
            const safeBase = sanitizeBaseName(file.originalname);
            callback(null, `${Date.now()}-${safeBase}${ext}`);
        },
    }),
    limits: {
        fileSize: 200 * 1024 * 1024,
    },
    fileFilter: (req, file, callback) => {
        const ext = path.extname(file.originalname || '').toLowerCase();
        if (!SUPPORTED_UPLOAD_EXTENSIONS.has(ext)) {
            return callback(new Error('Only IFC (.ifc) and Revit (.rvt) files are allowed'));
        }

        return callback(null, true);
    },
});

module.exports = upload;