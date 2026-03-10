import * as WebIFC from 'web-ifc';

let ifcAPI = null;

export async function initIfcAPI() {
    if (!ifcAPI) {
        ifcAPI = new WebIFC.IfcAPI();
        ifcAPI.SetWasmPath('/');
        await ifcAPI.Init();
    }
    return ifcAPI;
}

// ---------------------------------------------------------------------------
// Discipline Mapping
// ---------------------------------------------------------------------------

const DISCIPLINE_MAP = {
    // Architecture
    IfcWall: 'ARC', IfcWallStandardCase: 'ARC', IfcSlab: 'ARC',
    IfcDoor: 'ARC', IfcWindow: 'ARC', IfcCurtainWall: 'ARC',
    IfcStair: 'ARC', IfcStairFlight: 'ARC', IfcRoof: 'ARC',
    IfcRailing: 'ARC', IfcCovering: 'ARC', IfcSpace: 'ARC',
    IfcFurnishingElement: 'ARC',

    // Structural
    IfcBeam: 'STR', IfcColumn: 'STR', IfcPlate: 'STR',
    IfcMember: 'STR', IfcPile: 'STR', IfcFooting: 'STR',
    IfcReinforcingBar: 'STR', IfcReinforcingMesh: 'STR',
    IfcBuildingElementProxy: 'STR', IfcTendon: 'STR',

    // MEP
    IfcPipeSegment: 'MEP', IfcPipeFitting: 'MEP', IfcValve: 'MEP',
    IfcDuctSegment: 'MEP', IfcDuctFitting: 'MEP', IfcAirTerminal: 'MEP',
    IfcFlowSegment: 'MEP', IfcFlowFitting: 'MEP', IfcFlowTerminal: 'MEP',
    IfcFlowController: 'MEP', IfcFlowMovingDevice: 'MEP',
    IfcFlowStorageDevice: 'MEP', IfcDistributionElement: 'MEP',
    IfcCableSegment: 'MEP', IfcCableFitting: 'MEP',
    IfcElectricDistributionPoint: 'MEP', IfcLightFixture: 'MEP',
    IfcElectricAppliance: 'MEP', IfcSanitaryTerminal: 'MEP',
    IfcWasteTerminal: 'MEP', IfcFireSuppressionTerminal: 'MEP',
};

// Build typeID → class-name map from WebIFC numeric constants
const TYPE_ID_TO_CLASS = {};
function buildTypeMap() {
    if (Object.keys(TYPE_ID_TO_CLASS).length > 0) return;
    for (const className of Object.keys(DISCIPLINE_MAP)) {
        const constName = className.toUpperCase();
        const typeId = WebIFC[constName];
        if (typeId !== undefined) {
            TYPE_ID_TO_CLASS[typeId] = className;
        }
    }
    console.log(`🗺️ TypeID map built: ${Object.keys(TYPE_ID_TO_CLASS).length} classes mapped`);
}

function getIfcClassName(api, modelID, expressID) {
    buildTypeMap();
    try {
        const line = api.GetLine(modelID, expressID, false);
        if (line && line.type !== undefined) {
            return TYPE_ID_TO_CLASS[line.type] || `IfcType_${line.type}`;
        }
    } catch (_) { }
    return 'Unknown';
}

function getDiscipline(ifcClass) {
    return DISCIPLINE_MAP[ifcClass] || 'Unknown';
}

// ---------------------------------------------------------------------------
// Extract IfcSite geo-coordinates (IFC DMS → decimal degrees)
// ---------------------------------------------------------------------------

function dmsToDecimal(dmsArray) {
    if (!Array.isArray(dmsArray) || dmsArray.length < 3) return null;
    const [deg, min, sec, millionths = 0] = dmsArray;
    const sign = deg < 0 ? -1 : 1;
    return sign * (Math.abs(deg) + min / 60 + sec / 3600 + millionths / 3_600_000_000);
}

export function getSiteCoordinates(api, modelID) {
    try {
        const siteIDs = api.GetLineIDsWithType(modelID, WebIFC.IFCSITE);
        if (!siteIDs || siteIDs.size() === 0) return null;

        const site = api.GetLine(modelID, siteIDs.get(0), false);
        if (!site) return null;

        const lat = site.RefLatitude?.value ?? site.RefLatitude;
        const lon = site.RefLongitude?.value ?? site.RefLongitude;
        const elev = site.RefElevation?.value ?? site.RefElevation ?? 0;

        const latDec = dmsToDecimal(Array.isArray(lat) ? lat : null);
        const lonDec = dmsToDecimal(Array.isArray(lon) ? lon : null);

        if (latDec !== null && lonDec !== null && (latDec !== 0 || lonDec !== 0)) {
            console.log(`🌏 IfcSite geo-coords: lat=${latDec.toFixed(6)}, lon=${lonDec.toFixed(6)}, elev=${elev}m`);
            return { lat: latDec, lon: lonDec, elevation: Number(elev) || 0 };
        }
    } catch (e) {
        console.warn('⚠️ Could not read IfcSite coordinates:', e.message);
    }
    return null;
}

/**
 * Lightweight: opens an IFC model, reads ONLY the IfcSite entity, then closes it.
 * Used by the placement modal to show detected coordinates before full parsing.
 * Returns { lat, lon, elevation } or null.
 */
export async function peekIfcSiteCoords(buffer) {
    const api = await initIfcAPI();
    let modelID;
    try {
        const uint8 = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
        modelID = api.OpenModel(uint8);
        return getSiteCoordinates(api, modelID);
    } catch (e) {
        console.warn('⚠️ peekIfcSiteCoords failed:', e.message);
        return null;
    } finally {
        if (modelID !== undefined) {
            try { api.CloseModel(modelID); } catch (_) { }
        }
    }
}

// ---------------------------------------------------------------------------
// Core parse function (shared)
// ---------------------------------------------------------------------------

async function _parseIfc(uint8data) {
    const api = await initIfcAPI();
    const modelID = api.OpenModel(uint8data);

    // Try to extract site coordinates before processing geometry
    const siteCoords = getSiteCoordinates(api, modelID);

    const rawElements = [];

    api.StreamAllMeshes(modelID, (mesh) => {
        const expressID = mesh.expressID;
        const geometries = mesh.geometries;

        let minX = Infinity, minY = Infinity, minZ = Infinity;
        let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

        for (let i = 0; i < geometries.size(); i++) {
            const placed = geometries.get(i);
            const geom = api.GetGeometry(modelID, placed.geometryExpressID);
            const m = placed.flatTransformation;

            if (!m || m.length < 16) continue;

            const verts = api.GetVertexArray(geom.GetVertexData(), geom.GetVertexDataSize());

            for (let j = 0; j < verts.length; j += 6) {
                const vx = verts[j], vy = verts[j + 1], vz = verts[j + 2];
                const tx = m[0] * vx + m[4] * vy + m[8] * vz + m[12];
                const ty = m[1] * vx + m[5] * vy + m[9] * vz + m[13];
                const tz = m[2] * vx + m[6] * vy + m[10] * vz + m[14];

                if (tx < minX) minX = tx; if (tx > maxX) maxX = tx;
                if (ty < minY) minY = ty; if (ty > maxY) maxY = ty;
                if (tz < minZ) minZ = tz; if (tz > maxZ) maxZ = tz;
            }

            geom.delete();
        }

        if (minX !== Infinity) {
            const ifcClass = getIfcClassName(api, modelID, expressID);
            const discipline = getDiscipline(ifcClass);

            rawElements.push({
                id: `ifc-${modelID}-express-${expressID}`,
                expressID,
                ifcClass,
                discipline,
                boundingBox: {
                    min: { x: minX, y: minY, z: minZ },
                    max: { x: maxX, y: maxY, z: maxZ }
                }
            });
        }
    });

    api.CloseModel(modelID);

    if (rawElements.length === 0) return { elements: [], siteCoords };

    // --- Auto-scale mm → m ---
    let gMinX = Infinity, gMaxX = -Infinity;
    rawElements.forEach(el => {
        if (el.boundingBox.min.x < gMinX) gMinX = el.boundingBox.min.x;
        if (el.boundingBox.max.x > gMaxX) gMaxX = el.boundingBox.max.x;
    });
    const scale = (gMaxX - gMinX) > 1000 ? 0.001 : 1.0;

    rawElements.forEach(el => {
        const bb = el.boundingBox;
        bb.min.x *= scale; bb.min.y *= scale; bb.min.z *= scale;
        bb.max.x *= scale; bb.max.y *= scale; bb.max.z *= scale;
    });

    // --- Re-compute global bounds ---
    let globMinX = Infinity, globMaxX = -Infinity;
    let globMinY = Infinity, globMaxY = -Infinity;
    let globMinZ = Infinity, globMaxZ = -Infinity;
    rawElements.forEach(el => {
        const bb = el.boundingBox;
        if (bb.min.x < globMinX) globMinX = bb.min.x;
        if (bb.max.x > globMaxX) globMaxX = bb.max.x;
        if (bb.min.y < globMinY) globMinY = bb.min.y;
        if (bb.max.y > globMaxY) globMaxY = bb.max.y;
        if (bb.min.z < globMinZ) globMinZ = bb.min.z;
        if (bb.max.z > globMaxZ) globMaxZ = bb.max.z;
    });

    // --- Center at origin (X,Y) / sit on Z=0 ---
    const cx = (globMinX + globMaxX) / 2;
    const cy = (globMinY + globMaxY) / 2;
    const cz = globMinZ;

    rawElements.forEach(el => {
        const bb = el.boundingBox;
        bb.min.x -= cx; bb.max.x -= cx;
        bb.min.y -= cy; bb.max.y -= cy;
        bb.min.z -= cz; bb.max.z -= cz;
    });

    console.log(`🏗️ Parsed ${rawElements.length} elements`);
    const disciplineCounts = rawElements.reduce((acc, el) => {
        acc[el.discipline] = (acc[el.discipline] || 0) + 1;
        return acc;
    }, {});
    console.log('📊 Discipline breakdown:', disciplineCounts);

    return { elements: rawElements, siteCoords };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Parse from an ArrayBuffer (for File objects from <input type="file">) */
export async function parseIfcBuffer(buffer) {
    return _parseIfc(new Uint8Array(buffer));
}

/** Parse from a URL (public folder files) */
export async function parseIfcFileForBoundingBoxes(fileUrl) {
    const response = await fetch(fileUrl);
    if (!response.ok) throw new Error(`Failed to fetch IFC file: ${fileUrl}`);
    const data = await response.arrayBuffer();
    return _parseIfc(new Uint8Array(data));
}
