const path = require('path');

const { BIM_FILE_FORMAT } = require('./constants');
const { parseIfcFile } = require('./ifcParser');
const { parseRevitFile } = require('./revitParser');

function detectFileFormat(fileAbsolutePath, fileName = '') {
    const ext = path.extname(fileAbsolutePath || fileName || '').toLowerCase();
    if (ext === '.ifc') return BIM_FILE_FORMAT.IFC;
    if (ext === '.rvt') return BIM_FILE_FORMAT.REVIT;
    return null;
}

async function parseModelFile({ fileAbsolutePath, fileName }) {
    const fileFormat = detectFileFormat(fileAbsolutePath, fileName);

    if (fileFormat === BIM_FILE_FORMAT.IFC) {
        const parsed = await parseIfcFile(fileAbsolutePath);
        return {
            ...parsed,
            fileFormat,
            metadata: {
                integrityValid: parsed.elements.length > 0,
            },
            validationScope: {
                format: fileFormat,
                geometryAvailable: true,
                attributeAvailable: true,
                clashAvailable: true,
                spatialAvailable: true,
            },
        };
    }

    if (fileFormat === BIM_FILE_FORMAT.REVIT) {
        const parsed = await parseRevitFile(fileAbsolutePath);
        return {
            ...parsed,
            fileFormat,
            validationScope: {
                format: fileFormat,
                geometryAvailable: false,
                attributeAvailable: false,
                clashAvailable: false,
                spatialAvailable: false,
            },
        };
    }

    throw new Error('Unsupported file format. Only IFC and Revit RVT files are supported');
}

module.exports = {
    parseModelFile,
    detectFileFormat,
};
