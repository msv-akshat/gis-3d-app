const fs = require('fs/promises');
const WebIFC = require('web-ifc');

let ifcAPI = null;

const DISCIPLINE_MAP = {
    IfcWall: 'ARC', IfcWallStandardCase: 'ARC', IfcSlab: 'ARC',
    IfcDoor: 'ARC', IfcWindow: 'ARC', IfcCurtainWall: 'ARC',
    IfcStair: 'ARC', IfcStairFlight: 'ARC', IfcRoof: 'ARC',
    IfcRailing: 'ARC', IfcCovering: 'ARC', IfcSpace: 'ARC',
    IfcFurnishingElement: 'ARC',
    IfcBeam: 'STR', IfcColumn: 'STR', IfcPlate: 'STR',
    IfcMember: 'STR', IfcPile: 'STR', IfcFooting: 'STR',
    IfcReinforcingBar: 'STR', IfcReinforcingMesh: 'STR',
    IfcBuildingElementProxy: 'STR', IfcTendon: 'STR',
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
}

async function initIfcAPI() {
    if (!ifcAPI) {
        ifcAPI = new WebIFC.IfcAPI();
        await ifcAPI.Init();
    }
    return ifcAPI;
}

function getIfcClassName(api, modelID, expressID) {
    buildTypeMap();
    try {
        const line = api.GetLine(modelID, expressID, false);
        if (line && line.type !== undefined) {
            return TYPE_ID_TO_CLASS[line.type] || `IfcType_${line.type}`;
        }
    } catch (_) {
        return 'Unknown';
    }
    return 'Unknown';
}

function getDiscipline(ifcClass) {
    return DISCIPLINE_MAP[ifcClass] || 'Unknown';
}

function dmsToDecimal(dmsArray) {
    if (!Array.isArray(dmsArray) || dmsArray.length < 3) return null;
    const [deg, min, sec, millionths = 0] = dmsArray;
    const sign = deg < 0 ? -1 : 1;
    return sign * (Math.abs(deg) + min / 60 + sec / 3600 + millionths / 3600000000);
}

function getSiteCoordinates(api, modelID) {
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
            return { lat: latDec, lon: lonDec, elevation: Number(elev) || 0 };
        }
    } catch (_) {
        return null;
    }

    return null;
}

function detectIfcVersionFromHeader(rawBuffer) {
    if (!rawBuffer) return null;
    try {
        const decoder = new TextDecoder('utf-8');
        const bytes = rawBuffer instanceof Uint8Array ? rawBuffer : new Uint8Array(rawBuffer);
        const header = decoder.decode(bytes.slice(0, 4096));
        const schemaMatch = header.match(/FILE_SCHEMA\s*\(\s*\(\s*'([^']+)'/i);
        return schemaMatch?.[1] || null;
    } catch (_) {
        return null;
    }
}

async function parseIfcFile(fileAbsolutePath) {
    const api = await initIfcAPI();
    const rawBuffer = await fs.readFile(fileAbsolutePath);
    const uint8 = rawBuffer instanceof Uint8Array ? rawBuffer : new Uint8Array(rawBuffer);
    const modelID = api.OpenModel(uint8);

    try {
        const siteCoords = getSiteCoordinates(api, modelID);
        const rawElements = [];

        api.StreamAllMeshes(modelID, (mesh) => {
            const expressID = mesh.expressID;
            const geometries = mesh.geometries;

            let minX = Infinity;
            let minY = Infinity;
            let minZ = Infinity;
            let maxX = -Infinity;
            let maxY = -Infinity;
            let maxZ = -Infinity;

            for (let index = 0; index < geometries.size(); index += 1) {
                const placed = geometries.get(index);
                const geom = api.GetGeometry(modelID, placed.geometryExpressID);
                const matrix = placed.flatTransformation;

                if (!matrix || matrix.length < 16) {
                    geom.delete();
                    continue;
                }

                const verts = api.GetVertexArray(geom.GetVertexData(), geom.GetVertexDataSize());

                for (let vertexIndex = 0; vertexIndex < verts.length; vertexIndex += 6) {
                    const vx = verts[vertexIndex];
                    const vy = verts[vertexIndex + 1];
                    const vz = verts[vertexIndex + 2];
                    const tx = matrix[0] * vx + matrix[4] * vy + matrix[8] * vz + matrix[12];
                    const ty = matrix[1] * vx + matrix[5] * vy + matrix[9] * vz + matrix[13];
                    const tz = matrix[2] * vx + matrix[6] * vy + matrix[10] * vz + matrix[14];

                    minX = Math.min(minX, tx);
                    minY = Math.min(minY, ty);
                    minZ = Math.min(minZ, tz);
                    maxX = Math.max(maxX, tx);
                    maxY = Math.max(maxY, ty);
                    maxZ = Math.max(maxZ, tz);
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
                        max: { x: maxX, y: maxY, z: maxZ },
                    },
                });
            }
        });

        if (rawElements.length === 0) {
            return {
                rawBuffer,
                ifcVersion: detectIfcVersionFromHeader(rawBuffer),
                elements: [],
                siteCoords,
                disciplineCounts: {},
            };
        }

        let gMinX = Infinity;
        let gMaxX = -Infinity;
        for (const element of rawElements) {
            gMinX = Math.min(gMinX, element.boundingBox.min.x);
            gMaxX = Math.max(gMaxX, element.boundingBox.max.x);
        }

        const scale = (gMaxX - gMinX) > 1000 ? 0.001 : 1.0;

        for (const element of rawElements) {
            const bb = element.boundingBox;
            bb.min.x *= scale;
            bb.min.y *= scale;
            bb.min.z *= scale;
            bb.max.x *= scale;
            bb.max.y *= scale;
            bb.max.z *= scale;
        }

        let globMinX = Infinity;
        let globMaxX = -Infinity;
        let globMinY = Infinity;
        let globMaxY = -Infinity;
        let globMinZ = Infinity;
        for (const element of rawElements) {
            const bb = element.boundingBox;
            globMinX = Math.min(globMinX, bb.min.x);
            globMaxX = Math.max(globMaxX, bb.max.x);
            globMinY = Math.min(globMinY, bb.min.y);
            globMaxY = Math.max(globMaxY, bb.max.y);
            globMinZ = Math.min(globMinZ, bb.min.z);
        }

        const cx = (globMinX + globMaxX) / 2;
        const cy = (globMinY + globMaxY) / 2;
        const cz = globMinZ;

        for (const element of rawElements) {
            const bb = element.boundingBox;
            bb.min.x -= cx;
            bb.max.x -= cx;
            bb.min.y -= cy;
            bb.max.y -= cy;
            bb.min.z -= cz;
            bb.max.z -= cz;
        }

        const disciplineCounts = rawElements.reduce((accumulator, element) => {
            accumulator[element.discipline] = (accumulator[element.discipline] || 0) + 1;
            return accumulator;
        }, {});

        return {
            rawBuffer,
            ifcVersion: detectIfcVersionFromHeader(rawBuffer),
            elements: rawElements,
            siteCoords,
            disciplineCounts,
        };
    } finally {
        api.CloseModel(modelID);
    }
}

module.exports = {
    parseIfcFile,
    detectIfcVersionFromHeader,
};