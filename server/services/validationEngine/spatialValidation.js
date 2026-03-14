const { DEFAULT_ANCHOR, MPD_LAT, RULE_CATEGORIES, VALIDATION_STATUS } = require('./constants');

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

function haversineDistanceMeters(lat1, lon1, lat2, lon2) {
    const toRad = (value) => (value * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return 6371000 * c;
}

function buildGlobalSpan(elements) {
    if (!elements.length) return null;

    let minX = Infinity;
    let minY = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let maxZ = -Infinity;

    for (const element of elements) {
        const bb = element.boundingBox;
        if (!bb) continue;
        minX = Math.min(minX, bb.min.x);
        minY = Math.min(minY, bb.min.y);
        minZ = Math.min(minZ, bb.min.z);
        maxX = Math.max(maxX, bb.max.x);
        maxY = Math.max(maxY, bb.max.y);
        maxZ = Math.max(maxZ, bb.max.z);
    }

    return {
        minX,
        minY,
        minZ,
        maxX,
        maxY,
        maxZ,
        maxDimension: Math.max(maxX - minX, maxY - minY, maxZ - minZ),
    };
}

function resolveAnchor({ placement, siteCoords }) {
    if (placement?.mode === 'latlon') {
        return {
            lon: placement.lon,
            lat: placement.lat,
            alt: placement.alt ?? 0,
            heading: placement.heading || 0,
            pitch: placement.pitch || 0,
            roll: placement.roll || 0,
            scale: placement.scale || 1,
        };
    }

    if (placement?.mode === 'xyz') {
        const mpdLon = MPD_LAT * Math.cos((DEFAULT_ANCHOR.lat * Math.PI) / 180);
        return {
            lon: DEFAULT_ANCHOR.lon + (placement.xOff || 0) / mpdLon,
            lat: DEFAULT_ANCHOR.lat + (placement.yOff || 0) / MPD_LAT,
            alt: placement.zOff || 0,
            heading: placement.heading || 0,
            pitch: placement.pitch || 0,
            roll: placement.roll || 0,
            scale: placement.scale || 1,
        };
    }

    if (siteCoords && Number.isFinite(siteCoords.lat) && Number.isFinite(siteCoords.lon)) {
        return {
            lon: siteCoords.lon,
            lat: siteCoords.lat,
            alt: siteCoords.elevation || 0,
            heading: placement?.heading || 0,
            pitch: placement?.pitch || 0,
            roll: placement?.roll || 0,
            scale: placement?.scale || 1,
        };
    }

    return {
        ...DEFAULT_ANCHOR,
        heading: placement?.heading || 0,
        pitch: placement?.pitch || 0,
        roll: placement?.roll || 0,
        scale: placement?.scale || 1,
    };
}

const spatialRules = [
    {
        id: 'spatial.siteLocation',
        title: 'IFC site location validation',
        category: RULE_CATEGORIES.SPATIAL,
        run: (context, rule) => {
            if (context.validationScope?.spatialAvailable === false) {
                return buildResult(rule, VALIDATION_STATUS.PASS, 'Spatial checks are out of scope for this file format');
            }

            const site = context.siteCoords;
            if (!site || !Number.isFinite(site.lat) || !Number.isFinite(site.lon)) {
                return buildResult(rule, VALIDATION_STATUS.FAIL, 'IfcSite location is missing or invalid');
            }
            if (Math.abs(site.lat) > 90 || Math.abs(site.lon) > 180) {
                return buildResult(rule, VALIDATION_STATUS.FAIL, 'IfcSite location is outside valid coordinate ranges');
            }
            return buildResult(rule, VALIDATION_STATUS.PASS, 'IfcSite location is valid');
        },
    },
    {
        id: 'spatial.crsInformation',
        title: 'CRS information validation',
        category: RULE_CATEGORIES.SPATIAL,
        run: (context, rule) => {
            if (context.validationScope?.spatialAvailable === false) {
                return buildResult(rule, VALIDATION_STATUS.PASS, 'CRS checks are out of scope for this file format');
            }

            return context.siteCoords
                ? buildResult(rule, VALIDATION_STATUS.PASS, 'CRS evidence present through IfcSite coordinates')
                : buildResult(rule, VALIDATION_STATUS.FAIL, 'CRS evidence missing (no IfcSite reference coordinates)');
        },
    },
    {
        id: 'spatial.unitsValidation',
        title: 'Units validation',
        category: RULE_CATEGORIES.SPATIAL,
        run: (context, rule) => {
            if (context.validationScope?.spatialAvailable === false) {
                return buildResult(rule, VALIDATION_STATUS.PASS, 'Units checks are out of scope for this file format');
            }

            const span = context.globalSpan;
            if (!span || !Number.isFinite(span.maxDimension)) {
                return buildResult(rule, VALIDATION_STATUS.FAIL, 'Unable to infer model unit consistency');
            }
            if (span.maxDimension > 20000) {
                return buildResult(rule, VALIDATION_STATUS.FAIL, `Model extents (${span.maxDimension.toFixed(2)}m) indicate possible unit mismatch`);
            }
            return buildResult(rule, VALIDATION_STATUS.PASS, 'Model extents are within expected metric range');
        },
    },
    {
        id: 'spatial.scaleValidation',
        title: 'Scale validation',
        category: RULE_CATEGORIES.SPATIAL,
        run: (context, rule) => {
            if (context.validationScope?.spatialAvailable === false) {
                return buildResult(rule, VALIDATION_STATUS.PASS, 'Scale checks are out of scope for this file format');
            }

            const scale = context.anchor?.scale ?? 1;
            if (!Number.isFinite(scale) || scale <= 0) {
                return buildResult(rule, VALIDATION_STATUS.FAIL, 'Model scale is invalid');
            }
            if (scale < 0.01 || scale > 100) {
                return buildResult(rule, VALIDATION_STATUS.FAIL, `Model scale ${scale} is outside accepted range [0.01, 100]`);
            }
            return buildResult(rule, VALIDATION_STATUS.PASS, `Model scale ${scale} is within accepted range`);
        },
    },
    {
        id: 'spatial.coordinateConsistency',
        title: 'Coordinate consistency',
        category: RULE_CATEGORIES.SPATIAL,
        run: (context, rule) => {
            if (context.validationScope?.spatialAvailable === false) {
                return buildResult(rule, VALIDATION_STATUS.PASS, 'Coordinate checks are out of scope for this file format');
            }

            const invalid = context.elements.filter((element) => {
                const bb = element.boundingBox;
                return !Number.isFinite(bb?.min?.x) || !Number.isFinite(bb?.min?.y) || !Number.isFinite(bb?.min?.z)
                    || !Number.isFinite(bb?.max?.x) || !Number.isFinite(bb?.max?.y) || !Number.isFinite(bb?.max?.z);
            });
            return invalid.length > 0
                ? buildResult(
                    rule,
                    VALIDATION_STATUS.FAIL,
                    `${invalid.length} element(s) have non-finite coordinates`,
                    { sample: invalid.slice(0, 20).map((element) => element.id) },
                    invalid.map((element) => element.id).filter(Boolean)
                )
                : buildResult(rule, VALIDATION_STATUS.PASS, 'Element coordinate values are consistent');
        },
    },
    {
        id: 'spatial.modelAlignment',
        title: 'Model alignment verification',
        category: RULE_CATEGORIES.SPATIAL,
        run: (context, rule) => {
            if (context.validationScope?.spatialAvailable === false) {
                return buildResult(rule, VALIDATION_STATUS.PASS, 'Alignment checks are out of scope for this file format');
            }

            if (!context.anchor || !Number.isFinite(context.anchor.lat) || !Number.isFinite(context.anchor.lon)) {
                return buildResult(rule, VALIDATION_STATUS.FAIL, 'Model alignment anchor is missing or invalid');
            }
            return buildResult(rule, VALIDATION_STATUS.PASS, 'Model alignment anchor is valid');
        },
    },
    {
        id: 'spatial.positionAccuracy',
        title: 'Position accuracy validation',
        category: RULE_CATEGORIES.SPATIAL,
        run: (context, rule) => {
            if (context.validationScope?.spatialAvailable === false) {
                return buildResult(rule, VALIDATION_STATUS.PASS, 'Position checks are out of scope for this file format');
            }

            if (!context.siteCoords || !context.anchor) {
                return buildResult(rule, VALIDATION_STATUS.FAIL, 'Position accuracy cannot be verified without site and anchor coordinates');
            }

            const distance = haversineDistanceMeters(context.siteCoords.lat, context.siteCoords.lon, context.anchor.lat, context.anchor.lon);
            if (distance > 5000) {
                return buildResult(rule, VALIDATION_STATUS.FAIL, `Anchor is ${distance.toFixed(0)}m away from IfcSite location`, { distanceMeters: distance });
            }
            return buildResult(rule, VALIDATION_STATUS.PASS, `Anchor-to-site distance ${distance.toFixed(1)}m is acceptable`, { distanceMeters: distance });
        },
    },
];

module.exports = {
    spatialRules,
    buildGlobalSpan,
    resolveAnchor,
};