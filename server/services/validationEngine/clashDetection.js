function checkAABBCollision(boxA, boxB) {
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

function overlapVolume(boxA, boxB) {
    if (!boxA || !boxB) return 0;
    const ox = Math.min(boxA.max.x, boxB.max.x) - Math.max(boxA.min.x, boxB.min.x);
    const oy = Math.min(boxA.max.y, boxB.max.y) - Math.max(boxA.min.y, boxB.min.y);
    const oz = Math.min(boxA.max.z, boxB.max.z) - Math.max(boxA.min.z, boxB.min.z);
    if (ox <= 0 || oy <= 0 || oz <= 0) return 0;
    return ox * oy * oz;
}

function detectAllClashes(groupA, groupB) {
    const estimateCellSize = () => {
        const sample = [...groupA.slice(0, 100), ...groupB.slice(0, 100)];
        if (!sample.length) return 5;
        let total = 0;
        let count = 0;
        for (const element of sample) {
            const bb = element.boundingBox;
            if (!bb) continue;
            const dx = Math.abs(bb.max.x - bb.min.x);
            const dy = Math.abs(bb.max.y - bb.min.y);
            const dz = Math.abs(bb.max.z - bb.min.z);
            total += (dx + dy + dz) / 3;
            count += 1;
        }
        return Math.max((count ? total / count : 5) * 1.5, 1);
    };

    const cellSize = estimateCellSize();
    const hash = (x, y, z) => `${x}|${y}|${z}`;
    const toCell = (value) => Math.floor(value / cellSize);
    const grid = new Map();

    for (const element of groupB) {
        const bb = element.boundingBox;
        if (!bb) continue;
        const minX = toCell(bb.min.x);
        const maxX = toCell(bb.max.x);
        const minY = toCell(bb.min.y);
        const maxY = toCell(bb.max.y);
        const minZ = toCell(bb.min.z);
        const maxZ = toCell(bb.max.z);

        for (let x = minX; x <= maxX; x += 1) {
            for (let y = minY; y <= maxY; y += 1) {
                for (let z = minZ; z <= maxZ; z += 1) {
                    const key = hash(x, y, z);
                    if (!grid.has(key)) grid.set(key, []);
                    grid.get(key).push(element);
                }
            }
        }
    }

    const clashes = [];
    const seen = new Set();
    for (const elementA of groupA) {
        const bbA = elementA.boundingBox;
        if (!bbA) continue;
        const minX = toCell(bbA.min.x);
        const maxX = toCell(bbA.max.x);
        const minY = toCell(bbA.min.y);
        const maxY = toCell(bbA.max.y);
        const minZ = toCell(bbA.min.z);
        const maxZ = toCell(bbA.max.z);

        const candidates = new Set();
        for (let x = minX; x <= maxX; x += 1) {
            for (let y = minY; y <= maxY; y += 1) {
                for (let z = minZ; z <= maxZ; z += 1) {
                    const bucket = grid.get(hash(x, y, z));
                    if (!bucket) continue;
                    for (const item of bucket) candidates.add(item);
                }
            }
        }

        for (const elementB of candidates) {
            const pairKey = `${elementA.id}::${elementB.id}`;
            if (seen.has(pairKey)) continue;
            seen.add(pairKey);

            if (checkAABBCollision(elementA.boundingBox, elementB.boundingBox)) {
                clashes.push({ idA: elementA.id, idB: elementB.id });
            }
        }
    }

    return clashes;
}

const DISCIPLINE_PAIRS = [
    { a: 'ARC', b: 'STR', label: 'Architecture ↔ Structural' },
    { a: 'ARC', b: 'MEP', label: 'Architecture ↔ MEP' },
    { a: 'STR', b: 'MEP', label: 'Structural ↔ MEP' },
];

function clashSeverity(volume) {
    if (volume > 2) return { label: 'CRITICAL', color: '#ff2020' };
    if (volume > 0.5) return { label: 'MAJOR', color: '#ff8800' };
    if (volume > 0.1) return { label: 'MINOR', color: '#ffcc00' };
    return { label: 'TRIVIAL', color: '#44dd88' };
}

function detectClashesByDiscipline(elements) {
    const groups = {};
    for (const element of elements) {
        const discipline = element.discipline || 'Unknown';
        if (!groups[discipline]) groups[discipline] = [];
        groups[discipline].push(element);
    }

    const elementMap = Object.fromEntries(elements.map((element) => [element.id, element]));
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
        const enriched = rawPairs
            .map((pairRecord) => {
                const elementA = elementMap[pairRecord.idA];
                const elementB = elementMap[pairRecord.idB];
                const volume = overlapVolume(elementA?.boundingBox, elementB?.boundingBox);
                return {
                    idA: pairRecord.idA,
                    idB: pairRecord.idB,
                    elemA: elementA,
                    elemB: elementB,
                    volume,
                    severity: clashSeverity(volume),
                    disciplineA: pair.a,
                    disciplineB: pair.b,
                    pairLabel: pair.label,
                };
            })
            .sort((left, right) => right.volume - left.volume);

        byPair.push({ ...pair, clashes: enriched });
        allClashes = allClashes.concat(enriched);
    }

    const summary = {
        total: allClashes.length,
        byPair: {},
    };

    for (const pair of byPair) {
        summary.byPair[`${pair.a}-${pair.b}`] = pair.clashes.length;
    }

    return { byPair, allClashes, summary };
}

module.exports = {
    detectClashesByDiscipline,
};