const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');

const { SUPPORTED_REVIT_VERSIONS } = require('./constants');

function detectRevitVersion(buffer, fileName) {
    const text = Buffer.from(buffer).toString('latin1', 0, Math.min(buffer.length, 16384));

    const yearMatch = text.match(/20(1[6-9]|2[0-9])/);
    if (yearMatch && SUPPORTED_REVIT_VERSIONS.includes(yearMatch[0])) {
        return yearMatch[0];
    }

    const nameMatch = fileName?.match(/(?:_|-|\s)(20(1[6-9]|2[0-9]))(?:_|-|\s|\.)/i);
    if (nameMatch && SUPPORTED_REVIT_VERSIONS.includes(nameMatch[1])) {
        return nameMatch[1];
    }

    return null;
}

async function parseRevitFile(fileAbsolutePath) {
    const rawBuffer = await fs.readFile(fileAbsolutePath);
    const hash = crypto.createHash('sha256').update(rawBuffer).digest('hex');
    const fileName = path.basename(fileAbsolutePath);
    const revitVersion = detectRevitVersion(rawBuffer, fileName);

    return {
        rawBuffer,
        revitVersion,
        ifcVersion: null,
        elements: [],
        siteCoords: null,
        disciplineCounts: {},
        metadata: {
            fileHash: hash,
            fileSize: rawBuffer.length,
            integrityValid: rawBuffer.length > 0,
        },
    };
}

module.exports = {
    parseRevitFile,
};
