import { SUPPORTED_IFC_VERSIONS, VALIDATION_STATUS } from '../validation/constants';

export const SUPPORTED_REVIT_VERSIONS = ['2019', '2020', '2021', '2022', '2023', '2024', '2025', '2026'];

export const VALIDATION_SEVERITY_LEVELS = [VALIDATION_STATUS.PASS, VALIDATION_STATUS.FAIL];

export const VALIDATION_SCOPE = [
    'IFC: full validation (schema, geometry, attributes, clash, spatial)',
    'Revit RVT: preflight validation (file integrity + version + acceptance checks)',
    'One-click upload -> validate -> report -> approval routing workflow',
];

export const COMPLIANCE_ACCEPTANCE_CRITERIA = [
    'PASS / FAIL severity is enforced across all enabled rules',
    'IFC: schema must be supported and model must pass enabled geometry, attribute, clash, and spatial rules',
    'Revit: integrity and version checks must pass within current validation scope',
    'Approval route is Approved only when failed rules and detected clashes are both zero',
];

export const PLATFORM_DEPLOYMENT_PROFILE = {
    frontend: 'Vercel',
    backend: 'Render',
    database: 'MongoDB Atlas',
    storage: {
        ifc: 'server/uploads/ifc',
        reports: 'server/uploads/reports',
    },
    limits: {
        uploadSizeMb: 200,
        validationMode: 'Background worker',
        retentionPolicy: 'Disk cleanup scheduler',
    },
};

export const SYSTEM_PROFILE = {
    severities: VALIDATION_SEVERITY_LEVELS,
    supportedIfcVersions: SUPPORTED_IFC_VERSIONS,
    supportedRevitVersions: SUPPORTED_REVIT_VERSIONS,
    supportedFileFormats: ['IFC', 'REVIT'],
    validationScope: VALIDATION_SCOPE,
    acceptanceCriteria: COMPLIANCE_ACCEPTANCE_CRITERIA,
    deployment: PLATFORM_DEPLOYMENT_PROFILE,
};