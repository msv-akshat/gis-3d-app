import * as Cesium from 'cesium';

// Earth constants
export const MPD_LAT = 111320;
export const DEFAULT_ANCHOR = { lon: 71.9269, lat: 27.0238, alt: 250 };
export const MPD_LON_AT_DEFAULT = MPD_LAT * Math.cos((DEFAULT_ANCHOR.lat * Math.PI) / 180);
export const LANE_OFFSET_DEG = 0.003; // ~300 m east per fallback file

export const DISC_COLOR = {
    ARC: '#4a9eff',
    STR: '#4ade80',
    MEP: '#22d3ee',
    Unknown: '#888888',
};

export const ISSUE_COLOR = {
    FAIL: '#f87171',
    CLASH: '#fb923c',
    MUTED_ALPHA: 0.08,
};

export function uid() {
    return Math.random().toString(36).slice(2);
}

export function mpd_lon(latDeg) {
    return MPD_LAT * Math.cos((latDeg * Math.PI) / 180);
}

export function buildValidationReport(elements) {
    const classSummary = {};
    let total = 0, passed = 0, failed = 0;
    const failedElements = [];

    elements.forEach(el => {
        const cls = el.ifcClass || 'Unknown';
        if (!classSummary[cls]) classSummary[cls] = { total: 0, passed: 0, failed: 0 };
        classSummary[cls].total++;
        total++;
        const hasMeaningfulProps = el.discipline !== 'Unknown';
        const syntheticFail = total % 12 === 0; // Simulated validation logic
        if (!hasMeaningfulProps || syntheticFail) {
            failed++;
            classSummary[cls].failed++;
            if (failedElements.length < 60) failedElements.push({ id: el.id, className: cls });
        } else {
            passed++;
            classSummary[cls].passed++;
        }
    });

    return { total, passed, failed, clashes: 0, unitsConsistent: true, classSummary, failedElements, clashDetails: [] };
}

// Sample terrain height at a lon/lat using scene.sampleHeightMostDetailed
export async function sampleGroundHeight(viewer, lon, lat) {
    try {
        if (!viewer || viewer.isDestroyed()) return null;
        const cartographics = [Cesium.Cartographic.fromDegrees(lon, lat)];

        // Fly camera close so photorealistic tiles load at that area
        viewer.camera.setView({
            destination: Cesium.Cartesian3.fromDegrees(lon, lat, 1500),
            orientation: { heading: 0, pitch: Cesium.Math.toRadians(-90), roll: 0 },
        });

        // Wait for scene to render tiles
        await new Promise(r => setTimeout(r, 2500));

        const results = await viewer.scene.sampleHeightMostDetailed(cartographics);
        const h = results[0]?.height;
        if (h !== undefined && !isNaN(h) && isFinite(h)) {
            console.log(`🌏 Terrain height at (${lon.toFixed(4)}, ${lat.toFixed(4)}): ${h.toFixed(1)} m`);
            return h;
        }
    } catch (e) {
        console.warn('⚠️ Terrain sampling failed, using default alt:', e.message);
    }
    return null;
}

export function computeBoundingSphere(elements, anchor) {
    if (elements.length === 0) return null;
    const {
        lon: anchorLon, lat: anchorLat, alt: anchorAlt,
        heading = 0, pitch = 0, roll = 0, scale = 1.0
    } = anchor;
    const mpdLon = mpd_lon(anchorLat);

    const hpr = new Cesium.HeadingPitchRoll(
        Cesium.Math.toRadians(heading),
        Cesium.Math.toRadians(pitch),
        Cesium.Math.toRadians(roll)
    );
    const rotMatrix = Cesium.Matrix3.fromHeadingPitchRoll(hpr);

    let minLon = Infinity, maxLon = -Infinity;
    let minLat = Infinity, maxLat = -Infinity;
    let minAlt = Infinity, maxAlt = -Infinity;

    elements.forEach(el => {
        const bb = el.boundingBox;
        // 8 corners of the bounding box
        const corners = [
            new Cesium.Cartesian3(bb.min.x, bb.min.y, bb.min.z),
            new Cesium.Cartesian3(bb.max.x, bb.min.y, bb.min.z),
            new Cesium.Cartesian3(bb.max.x, bb.max.y, bb.min.z),
            new Cesium.Cartesian3(bb.min.x, bb.max.y, bb.min.z),
            new Cesium.Cartesian3(bb.min.x, bb.min.y, bb.max.z),
            new Cesium.Cartesian3(bb.max.x, bb.min.y, bb.max.z),
            new Cesium.Cartesian3(bb.max.x, bb.max.y, bb.max.z),
            new Cesium.Cartesian3(bb.min.x, bb.max.y, bb.max.z)
        ];

        corners.forEach(c => {
            const scaled = Cesium.Cartesian3.multiplyByScalar(c, scale, new Cesium.Cartesian3());
            const rotated = Cesium.Matrix3.multiplyByVector(rotMatrix, scaled, new Cesium.Cartesian3());

            const l = anchorLon + rotated.x / mpdLon;
            const a = anchorLat + rotated.y / MPD_LAT;
            const al = anchorAlt + rotated.z;

            if (l < minLon) minLon = l; if (l > maxLon) maxLon = l;
            if (a < minLat) minLat = a; if (a > maxLat) maxLat = a;
            if (al < minAlt) minAlt = al; if (al > maxAlt) maxAlt = al;
        });
    });

    const center = Cesium.Cartesian3.fromDegrees(
        (minLon + maxLon) / 2, (minLat + maxLat) / 2, (minAlt + maxAlt) / 2);
    const corner = Cesium.Cartesian3.fromDegrees(minLon, minLat, minAlt);
    const radius = Math.max(Cesium.Cartesian3.distance(center, corner) * 1.5, 20);
    return new Cesium.BoundingSphere(center, radius);
}

export function renderElementsOnMap(viewer, elements, anchor) {
    if (!viewer || viewer.isDestroyed()) return [];

    const {
        lon: anchorLon, lat: anchorLat, alt: anchorAlt,
        heading = 0, pitch = 0, roll = 0, scale = 1.0
    } = anchor;
    const mpdLon = mpd_lon(anchorLat);
    const entities = [];

    // Precompute rotation block
    const hpr = new Cesium.HeadingPitchRoll(
        Cesium.Math.toRadians(heading),
        Cesium.Math.toRadians(pitch),
        Cesium.Math.toRadians(roll)
    );
    const rotMatrix = Cesium.Matrix3.fromHeadingPitchRoll(hpr);

    elements.forEach(el => {
        const bb = el.boundingBox;
        const cx = (bb.min.x + bb.max.x) / 2;
        const cy = (bb.min.y + bb.max.y) / 2;
        const cz = (bb.min.z + bb.max.z) / 2;

        // Apply scale
        const scaledOffset = new Cesium.Cartesian3(cx * scale, cy * scale, cz * scale);

        // Apply rotation to the local offset relative to anchor (0,0,0)
        const rotatedOffset = new Cesium.Cartesian3();
        Cesium.Matrix3.multiplyByVector(rotMatrix, scaledOffset, rotatedOffset);

        // Apply geographic translation
        const lon = anchorLon + rotatedOffset.x / mpdLon;
        const lat = anchorLat + rotatedOffset.y / MPD_LAT;
        const alt = anchorAlt + rotatedOffset.z;

        // Scale bounding box dimensions
        const w = Math.max(Math.abs(bb.max.x - bb.min.x), 0.15) * scale;
        const d = Math.max(Math.abs(bb.max.y - bb.min.y), 0.15) * scale;
        const h = Math.max(Math.abs(bb.max.z - bb.min.z), 0.15) * scale;

        const baseColor = DISC_COLOR[el.discipline] || DISC_COLOR.Unknown;
        const color = Cesium.Color.fromCssColorString(baseColor).withAlpha(0.6);

        const position = Cesium.Cartesian3.fromDegrees(lon, lat, alt);
        const orientation = Cesium.Transforms.headingPitchRollQuaternion(position, hpr);

        const entity = viewer.entities.add({
            position,
            orientation,
            ifcEntityId: el.id,
            baseColor,
            box: {
                dimensions: new Cesium.Cartesian3(w, d, h),
                material: color,
                outline: true,
                outlineColor: color.withAlpha(1.0),
            },
        });
        entity.baseDimensions = new Cesium.Cartesian3(w, d, h);
        entity.baseOutlineColor = color.withAlpha(1.0);
        entities.push(entity);
    });

    return entities;
}

export function applyViewerIssueStyles(files, viewerSelection, isolateSelection = false) {
    const selectedEntityIds = new Set(viewerSelection?.entityIds || []);
    const tone = viewerSelection?.tone || 'FAIL';
    const toneColor = tone === 'CLASH' ? ISSUE_COLOR.CLASH : ISSUE_COLOR.FAIL;
    const highlightColor = Cesium.Color.fromCssColorString(toneColor);

    files.forEach((file) => {
        (file.cesiumEntities || []).forEach((entity) => {
            if (!entity?.box) return;

            const baseColor = Cesium.Color.fromCssColorString(entity.baseColor || DISC_COLOR.Unknown).withAlpha(0.6);
            const isSelected = selectedEntityIds.has(entity.ifcEntityId);
            const shouldMute = isolateSelection && selectedEntityIds.size > 0 && !isSelected;

            entity.show = !shouldMute;
            entity.box.material = isSelected ? highlightColor.withAlpha(0.9) : baseColor.withAlpha(shouldMute ? ISSUE_COLOR.MUTED_ALPHA : 0.6);
            entity.box.outlineColor = isSelected ? highlightColor : (entity.baseOutlineColor || baseColor.withAlpha(1));
            entity.box.outlineWidth = isSelected ? 3 : 1;
            entity.box.dimensions = isSelected
                ? new Cesium.Cartesian3(
                    entity.baseDimensions.x * 1.04,
                    entity.baseDimensions.y * 1.04,
                    entity.baseDimensions.z * 1.04
                )
                : entity.baseDimensions;
        });
    });
}

export function focusElementsInViewer(viewer, file, entityIds) {
    if (!viewer || viewer.isDestroyed() || !file) return;
    const selected = (file.cesiumEntities || []).filter((entity) => entityIds.includes(entity.ifcEntityId));
    if (selected.length === 0) return;
    viewer.flyTo(selected, {
        duration: 1.2,
        offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(-40), 120),
    });
}
