/**
 * Clash Detection Utility Functions for 3D Elements
 */

/**
 * Checks if two Axis-Aligned Bounding Boxes (AABB) intersect.
 * @param {Object} boxA - { min: {x, y, z}, max: {x, y, z} }
 * @param {Object} boxB - { min: {x, y, z}, max: {x, y, z} }
 * @returns {boolean} True if they intersect, false otherwise.
 */
export function checkAABBCollision(boxA, boxB) {
    if (!boxA || !boxB) return false;
    if (!boxA.min || !boxA.max || !boxB.min || !boxB.max) return false;

    return (
        boxA.min.x <= boxB.max.x &&
        boxA.max.x >= boxB.min.x &&
        boxA.min.y <= boxB.max.y &&
        boxA.max.y >= boxB.min.y &&
        boxA.min.z <= boxB.max.z &&
        boxA.max.z >= boxB.min.z
    );
}

/**
 * Computes the overlap volume between two AABBs.
 * Returns 0 if they don't overlap.
 */
export function overlapVolume(boxA, boxB) {
    if (!boxA || !boxB) return 0;
    const ox = Math.min(boxA.max.x, boxB.max.x) - Math.max(boxA.min.x, boxB.min.x);
    const oy = Math.min(boxA.max.y, boxB.max.y) - Math.max(boxA.min.y, boxB.min.y);
    const oz = Math.min(boxA.max.z, boxB.max.z) - Math.max(boxA.min.z, boxB.min.z);
    if (ox <= 0 || oy <= 0 || oz <= 0) return 0;
    return ox * oy * oz;
}

/**
 * Computes the clashes between a set of elements and a single target element.
 * @param {Array} elements - Array of objects with an `id` and `boundingBox` (min, max).
 * @param {Object} targetElement - Object with `id` and `boundingBox`.
 * @returns {Array} Array of clashing element IDs.
 */
export function computeClashesForElement(elements, targetElement) {
    const clashes = [];
    for (const el of elements) {
        if (el.id !== targetElement.id && checkAABBCollision(el.boundingBox, targetElement.boundingBox)) {
            clashes.push(el.id);
        }
    }
    return clashes;
}

/**
 * Detects all clashes between two groups of elements.
 * @param {Array} groupA - Array of elements with boundingBoxes.
 * @param {Array} groupB - Array of elements with boundingBoxes.
 * @returns {Array} Array of clash records: { idA, idB }.
 */
export function detectAllClashes(groupA, groupB) {
    const clashes = [];
    for (const elA of groupA) {
        for (const elB of groupB) {
            if (checkAABBCollision(elA.boundingBox, elB.boundingBox)) {
                clashes.push({ idA: elA.id, idB: elB.id });
            }
        }
    }
    return clashes;
}

// ---------------------------------------------------------------------------
// Cross-Discipline Clash Detection
// ---------------------------------------------------------------------------

export const DISCIPLINE_LABELS = {
    ARC: { label: 'Architecture', short: 'ARC', color: '#4a9eff' },
    STR: { label: 'Structural', short: 'STR', color: '#4ade80' },
    MEP: { label: 'MEP', short: 'MEP', color: '#22d3ee' },
    Unknown: { label: 'Unknown', short: '???', color: '#888888' },
};

export const DISCIPLINE_PAIRS = [
    { a: 'ARC', b: 'STR', label: 'Architecture ↔ Structural' },
    { a: 'ARC', b: 'MEP', label: 'Architecture ↔ MEP' },
    { a: 'STR', b: 'MEP', label: 'Structural ↔ MEP' },
];

/**
 * Classify clash severity by overlap volume (m³).
 */
export function clashSeverity(vol) {
    if (vol > 2) return { label: 'CRITICAL', color: '#ff2020' };
    if (vol > 0.5) return { label: 'MAJOR', color: '#ff8800' };
    if (vol > 0.1) return { label: 'MINOR', color: '#ffcc00' };
    return { label: 'TRIVIAL', color: '#44dd88' };
}

/**
 * Detects ALL cross-discipline clashes within a flat array of parsed IFC elements.
 *
 * Each element must have: { id, expressID, ifcClass, discipline, boundingBox }
 *
 * Returns:
 * {
 *   byPair: [
 *     {
 *       disciplineA: 'ARC', disciplineB: 'STR',
 *       label: 'Architecture ↔ Structural',
 *       clashes: [{ idA, idB, elemA, elemB, volume, severity }]
 *     },
 *     ...
 *   ],
 *   allClashes: [ ...same clash objects merged... ],
 *   summary: { total, byPair: { 'ARC-STR': 8, ... } }
 * }
 */
export function detectClashesByDiscipline(elements) {
    // 1. Group elements by discipline
    const groups = {};
    for (const el of elements) {
        const disc = el.discipline || 'Unknown';
        if (!groups[disc]) groups[disc] = [];
        groups[disc].push(el);
    }

    console.log('🔬 Discipline groups:', Object.entries(groups).map(([k, v]) => `${k}: ${v.length}`).join(', '));

    // 2. Build a fast lookup map  id → element
    const elemMap = Object.fromEntries(elements.map(e => [e.id, e]));

    // 3. Run clash detection for each discipline pair
    const byPair = [];
    let allClashes = [];

    for (const pair of DISCIPLINE_PAIRS) {
        const groupA = groups[pair.a] || [];
        const groupB = groups[pair.b] || [];

        if (groupA.length === 0 || groupB.length === 0) {
            byPair.push({ ...pair, clashes: [] });
            continue;
        }

        const rawPairs = detectAllClashes(groupA, groupB);

        // Enrich with overlap volume and severity
        const enriched = rawPairs.map(p => {
            const elemA = elemMap[p.idA];
            const elemB = elemMap[p.idB];
            const vol = overlapVolume(elemA?.boundingBox, elemB?.boundingBox);
            return {
                idA: p.idA,
                idB: p.idB,
                elemA,
                elemB,
                volume: vol,
                severity: clashSeverity(vol),
                disciplineA: pair.a,
                disciplineB: pair.b,
                pairLabel: pair.label,
            };
        }).sort((a, b) => b.volume - a.volume); // most severe first

        byPair.push({ ...pair, clashes: enriched });
        allClashes = allClashes.concat(enriched);
    }

    // 4. Build summary
    const summary = {
        total: allClashes.length,
        byPair: {}
    };
    for (const p of byPair) {
        summary.byPair[`${p.a}-${p.b}`] = p.clashes.length;
    }

    console.log(`⚡ Cross-discipline clash detection complete: ${allClashes.length} total clashes`);
    console.log('📊 By pair:', summary.byPair);

    return { byPair, allClashes, summary };
}

/**
 * Utility to extract bounding boxes from Cesium 3D Tiles features
 */
export function getBoundingBoxFromCesiumFeature(feature) {
    try {
        const minX = feature.getProperty('minX') || 0;
        const maxX = feature.getProperty('maxX') || 0;
        const minY = feature.getProperty('minY') || 0;
        const maxY = feature.getProperty('maxY') || 0;
        const minZ = feature.getProperty('minZ') || 0;
        const maxZ = feature.getProperty('maxZ') || 0;

        return {
            min: { x: minX, y: minY, z: minZ },
            max: { x: maxX, y: maxY, z: maxZ }
        };
    } catch (err) {
        return null;
    }
}
