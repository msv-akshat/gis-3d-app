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

function getDimensions(box) {
    if (!box?.min || !box?.max) return null;
    return {
        x: Math.abs((box.max.x || 0) - (box.min.x || 0)),
        y: Math.abs((box.max.y || 0) - (box.min.y || 0)),
        z: Math.abs((box.max.z || 0) - (box.min.z || 0)),
    };
}

const geometryRules = [
    {
        id: 'geometry.dimensionChecks',
        title: 'Geometry dimension checks',
        category: RULE_CATEGORIES.GEOMETRY,
        run: (context, rule) => {
            if (context.validationScope?.geometryAvailable === false) {
                return buildResult(rule, VALIDATION_STATUS.PASS, 'Geometry checks are out of scope for this file format');
            }

            const invalid = [];
            for (const element of context.elements) {
                const dimensions = getDimensions(element.boundingBox);
                if (!dimensions || !Number.isFinite(dimensions.x) || !Number.isFinite(dimensions.y) || !Number.isFinite(dimensions.z)) {
                    invalid.push(element.id);
                    continue;
                }
                if (dimensions.x <= 0 || dimensions.y <= 0 || dimensions.z <= 0) {
                    invalid.push(element.id);
                }
            }

            return invalid.length > 0
                ? buildResult(rule, VALIDATION_STATUS.FAIL, `${invalid.length} element(s) have invalid dimensions`, { sample: invalid.slice(0, 30) }, invalid)
                : buildResult(rule, VALIDATION_STATUS.PASS, 'All element dimensions are valid');
        },
    },
    {
        id: 'geometry.duplicateObjectDetection',
        title: 'Duplicate object detection',
        category: RULE_CATEGORIES.GEOMETRY,
        run: (context, rule) => {
            if (context.validationScope?.geometryAvailable === false) {
                return buildResult(rule, VALIDATION_STATUS.PASS, 'Duplicate detection is out of scope for this file format');
            }

            const map = new Map();
            const duplicates = [];

            for (const element of context.elements) {
                const bb = element.boundingBox;
                const key = [
                    element.ifcClass,
                    bb?.min?.x?.toFixed?.(3),
                    bb?.min?.y?.toFixed?.(3),
                    bb?.min?.z?.toFixed?.(3),
                    bb?.max?.x?.toFixed?.(3),
                    bb?.max?.y?.toFixed?.(3),
                    bb?.max?.z?.toFixed?.(3),
                ].join('|');

                if (map.has(key)) {
                    duplicates.push({ original: map.get(key), duplicate: element.id });
                } else {
                    map.set(key, element.id);
                }
            }

            return duplicates.length > 0
                ? buildResult(
                    rule,
                    VALIDATION_STATUS.FAIL,
                    `${duplicates.length} potential duplicate object(s) detected`,
                    { sample: duplicates.slice(0, 20) },
                    duplicates.flatMap((entry) => [entry.original, entry.duplicate]).filter(Boolean)
                )
                : buildResult(rule, VALIDATION_STATUS.PASS, 'No duplicate objects detected');
        },
    },
];

module.exports = {
    geometryRules,
};