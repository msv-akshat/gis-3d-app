export const DEFAULT_RULE_CONFIG = {
    categories: {
        General: true,
        Geometry: true,
        Attribute: true,
        Clash: true,
        Spatial: true,
    },
    rules: {
        'general.fileIntegrity': true,
        'general.ifcVersion': true,
        'general.validationScope': true,
        'general.acceptanceCriteria': true,
        'geometry.dimensionChecks': true,
        'geometry.duplicateObjectDetection': true,
        'attribute.mandatoryAttributes': true,
        'attribute.ifcClassPresence': true,
        'clash.intersectionDetection': true,
        'spatial.siteLocation': true,
        'spatial.crsInformation': true,
        'spatial.unitsValidation': true,
        'spatial.scaleValidation': true,
        'spatial.coordinateConsistency': true,
        'spatial.modelAlignment': true,
        'spatial.positionAccuracy': true,
    },
};

const STORAGE_KEY = 'bim-validator-rule-config';

export function loadRuleConfig() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return DEFAULT_RULE_CONFIG;
        const parsed = JSON.parse(raw);
        return {
            categories: { ...DEFAULT_RULE_CONFIG.categories, ...(parsed.categories || {}) },
            rules: { ...DEFAULT_RULE_CONFIG.rules, ...(parsed.rules || {}) },
        };
    } catch (_) {
        return DEFAULT_RULE_CONFIG;
    }
}

export function saveRuleConfig(config) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}

export function resetRuleConfig() {
    localStorage.removeItem(STORAGE_KEY);
    return DEFAULT_RULE_CONFIG;
}
