const fs = require('fs');
const path = require('path');
const environment = require('../config/environment');

const ifcUploadsDir = path.resolve(environment.fileUploadPath);
const reportsUploadsDir = path.resolve(environment.reportStoragePath);
const uploadsRoot = path.resolve(path.join(ifcUploadsDir, '..'));

function ensureDirectory(directoryPath) {
    fs.mkdirSync(directoryPath, { recursive: true });
    return directoryPath;
}

function ensureUploadDirectories() {
    ensureDirectory(uploadsRoot);
    ensureDirectory(ifcUploadsDir);
    ensureDirectory(reportsUploadsDir);
}

function toPublicUploadPath(absolutePath) {
    const relative = path.relative(uploadsRoot, absolutePath).replace(/\\/g, '/');
    return `/uploads/${relative}`;
}

module.exports = {
    uploadsRoot,
    ifcUploadsDir,
    reportsUploadsDir,
    ensureDirectory,
    ensureUploadDirectories,
    toPublicUploadPath,
};