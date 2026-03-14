const VALIDATION_STATUS = {
    PASS: 'PASS',
    FAIL: 'FAIL',
};

const BIM_FILE_FORMAT = {
    IFC: 'IFC',
    REVIT: 'REVIT',
};

const RULE_CATEGORIES = {
    GENERAL: 'General',
    GEOMETRY: 'Geometry',
    ATTRIBUTE: 'Attribute',
    CLASH: 'Clash',
    SPATIAL: 'Spatial',
};

const SUPPORTED_IFC_VERSIONS = ['IFC2X3', 'IFC4', 'IFC4X1', 'IFC4X2', 'IFC4X3'];
const SUPPORTED_REVIT_VERSIONS = ['2019', '2020', '2021', '2022', '2023', '2024', '2025', '2026'];

const DEFAULT_ANCHOR = { lon: 71.9269, lat: 27.0238, alt: 250 };
const MPD_LAT = 111320;

module.exports = {
    VALIDATION_STATUS,
    BIM_FILE_FORMAT,
    RULE_CATEGORIES,
    SUPPORTED_IFC_VERSIONS,
    SUPPORTED_REVIT_VERSIONS,
    DEFAULT_ANCHOR,
    MPD_LAT,
};