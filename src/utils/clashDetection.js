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
 * @param {Array} groupA - Array of elements with boundingboxes.
 * @param {Array} groupB - Array of elements with boundingboxes.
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

/**
 * Utility to extract bounding boxes from Cesium 3D Tiles features
 * (assuming they have properties like minX, maxY, etc. or using Cesium.BoundingSphere)
 * This is a boilerplate function to show integration with Cesium structures.
 */
export function getBoundingBoxFromCesiumFeature(feature) {
    // If the model provides implicit bounding box properties in the IFC conversion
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
