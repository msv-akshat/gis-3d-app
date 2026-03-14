const {
    BIM_FILE_FORMAT,
    RULE_CATEGORIES,
    SUPPORTED_IFC_VERSIONS,
    SUPPORTED_REVIT_VERSIONS,
    VALIDATION_STATUS,
} = require('./constants');
const { geometryRules } = require('./geometryValidation');
const { attributeRules } = require('./attributeValidation');
const { spatialRules } = require('./spatialValidation');

function buildResult(rule, status, message, meta = {}, entityIds = []) {
    return {
        ruleId: rule.id,
        title: rule.title,
        category: rule.category,
        status,
        message,
        meta,
        entityIds,
    };
}

const generalRules = [
    {
        id: 'general.fileIntegrity',
        title: 'BIM file integrity',
        category: RULE_CATEGORIES.GENERAL,
        run: (context, rule) => {
            if (context.metadata?.integrityValid === false) {
                return buildResult(rule, VALIDATION_STATUS.FAIL, 'Uploaded file failed integrity checks');
            }

            if (context.fileFormat === BIM_FILE_FORMAT.REVIT) {
                return buildResult(rule, VALIDATION_STATUS.PASS, 'Revit file integrity checks passed', {
                    fileSize: context.metadata?.fileSize,
                    fileHash: context.metadata?.fileHash,
                });
            }

            if (context.elements.length === 0) {
                return buildResult(rule, VALIDATION_STATUS.FAIL, 'No parseable geometry elements found');
            }
            return buildResult(rule, VALIDATION_STATUS.PASS, 'Geometry entities parsed successfully', { count: context.elements.length });
        },
    },
    {
        id: 'general.ifcVersion',
        title: 'Schema/version support',
        category: RULE_CATEGORIES.GENERAL,
        run: (context, rule) => {
            if (context.fileFormat === BIM_FILE_FORMAT.REVIT) {
                const version = (context.revitVersion || '').toUpperCase();
                if (!version) {
                    return buildResult(rule, VALIDATION_STATUS.FAIL, 'Revit version was not detected');
                }

                const isSupported = SUPPORTED_REVIT_VERSIONS.includes(version);
                return isSupported
                    ? buildResult(rule, VALIDATION_STATUS.PASS, `Supported Revit version detected: ${version}`)
                    : buildResult(rule, VALIDATION_STATUS.FAIL, `Unsupported Revit version: ${version}`, { supported: SUPPORTED_REVIT_VERSIONS });
            }

            const version = (context.ifcVersion || '').toUpperCase();
            if (!version) {
                return buildResult(rule, VALIDATION_STATUS.FAIL, 'IFC schema version was not detected');
            }
            const isSupported = SUPPORTED_IFC_VERSIONS.some((value) => version.includes(value));
            return isSupported
                ? buildResult(rule, VALIDATION_STATUS.PASS, `Supported IFC version detected: ${version}`)
                : buildResult(rule, VALIDATION_STATUS.FAIL, `Unsupported IFC version: ${version}`, { supported: SUPPORTED_IFC_VERSIONS });
        },
    },
    {
        id: 'general.validationScope',
        title: 'Validation scope confirmation',
        category: RULE_CATEGORIES.GENERAL,
        run: (context, rule) => {
            const scope = context.validationScope || {};
            const format = scope.format || context.fileFormat || 'UNKNOWN';

            return buildResult(rule, VALIDATION_STATUS.PASS, `${format} validation scope confirmed`, {
                geometryAvailable: Boolean(scope.geometryAvailable),
                attributeAvailable: Boolean(scope.attributeAvailable),
                clashAvailable: Boolean(scope.clashAvailable),
                spatialAvailable: Boolean(scope.spatialAvailable),
            });
        },
    },
    {
        id: 'general.acceptanceCriteria',
        title: 'Acceptance criteria',
        category: RULE_CATEGORIES.GENERAL,
        run: (context, rule) => {
            if (context.fileFormat === BIM_FILE_FORMAT.REVIT) {
                const integrityOk = context.metadata?.integrityValid !== false;
                const versionDetected = Boolean(context.revitVersion);
                return integrityOk && versionDetected
                    ? buildResult(rule, VALIDATION_STATUS.PASS, 'Revit acceptance criteria met (integrity and version)')
                    : buildResult(rule, VALIDATION_STATUS.FAIL, 'Revit acceptance criteria not met', { integrityOk, versionDetected });
            }

            const hasElements = context.elements.length > 0;
            const hasSite = Boolean(context.siteCoords);
            const hasKnownClass = context.elements.some((element) => element.ifcClass && element.ifcClass !== 'Unknown');
            return hasElements && hasSite && hasKnownClass
                ? buildResult(rule, VALIDATION_STATUS.PASS, 'Baseline acceptance criteria met')
                : buildResult(rule, VALIDATION_STATUS.FAIL, 'Baseline acceptance criteria not met', { hasElements, hasSite, hasKnownClass });
        },
    },
];

const clashRules = [
    {
        id: 'clash.intersectionDetection',
        title: 'Intersection and clash detection',
        category: RULE_CATEGORIES.CLASH,
        run: (context, rule) => {
            if (context.validationScope?.clashAvailable === false) {
                return buildResult(rule, VALIDATION_STATUS.PASS, 'Clash detection is out of scope for this file format');
            }

            const total = context.clashReport?.summary?.total || 0;
            const entityIds = Array.from(new Set((context.clashes || []).flatMap((clash) => [clash.idA, clash.idB]).filter(Boolean)));
            return total > 0
                ? buildResult(rule, VALIDATION_STATUS.FAIL, `${total} cross-discipline clash(es) detected`, {
                    byPair: context.clashReport?.summary?.byPair || {},
                }, entityIds)
                : buildResult(rule, VALIDATION_STATUS.PASS, 'No cross-discipline clashes detected');
        },
    },
];

const RULES = [...generalRules, ...geometryRules, ...attributeRules, ...clashRules, ...spatialRules];

function isRuleEnabled(rule, config = {}) {
    const categories = config.categories || {};
    const rules = config.rules || {};
    if (Object.keys(categories).length === 0 && Object.keys(rules).length === 0) return true;
    return categories[rule.category] !== false && rules[rule.id] !== false;
}

function runValidationRules(context, config) {
    const results = [];
    for (const rule of RULES) {
        if (!isRuleEnabled(rule, config)) continue;
        try {
            results.push(rule.run(context, rule));
        } catch (error) {
            results.push({
                ruleId: rule.id,
                title: rule.title,
                category: rule.category,
                status: VALIDATION_STATUS.FAIL,
                message: `Rule execution error: ${error.message}`,
                meta: { error: error.message },
                entityIds: [],
            });
        }
    }
    return results;
}

module.exports = {
    runValidationRules,
};