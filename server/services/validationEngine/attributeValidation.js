const { RULE_CATEGORIES, VALIDATION_STATUS } = require('./constants');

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

const attributeRules = [
    {
        id: 'attribute.mandatoryAttributes',
        title: 'Mandatory attributes presence',
        category: RULE_CATEGORIES.ATTRIBUTE,
        run: (context, rule) => {
            if (context.validationScope?.attributeAvailable === false) {
                return buildResult(rule, VALIDATION_STATUS.PASS, 'Attribute checks are out of scope for this file format');
            }

            const missing = context.elements.filter((element) => !element.id || element.expressID === undefined);
            return missing.length > 0
                ? buildResult(rule, VALIDATION_STATUS.FAIL, `${missing.length} element(s) are missing mandatory identifiers`, {
                    sample: missing.slice(0, 20).map((element) => element.id),
                }, missing.map((element) => element.id).filter(Boolean))
                : buildResult(rule, VALIDATION_STATUS.PASS, 'Mandatory element attributes are present');
        },
    },
    {
        id: 'attribute.ifcClassPresence',
        title: 'IFC class presence',
        category: RULE_CATEGORIES.ATTRIBUTE,
        run: (context, rule) => {
            if (context.validationScope?.attributeAvailable === false) {
                return buildResult(rule, VALIDATION_STATUS.PASS, 'IFC class checks are out of scope for this file format');
            }

            const unknown = context.elements.filter((element) => !element.ifcClass || element.ifcClass === 'Unknown');
            return unknown.length > 0
                ? buildResult(rule, VALIDATION_STATUS.FAIL, `${unknown.length} element(s) have unknown IFC class`, {
                    sample: unknown.slice(0, 20).map((element) => element.id),
                }, unknown.map((element) => element.id).filter(Boolean))
                : buildResult(rule, VALIDATION_STATUS.PASS, 'All elements are mapped to known IFC classes');
        },
    },
];

module.exports = {
    attributeRules,
};