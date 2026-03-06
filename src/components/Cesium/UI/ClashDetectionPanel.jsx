import React, { useState, useEffect, useRef } from 'react';
import * as Cesium from 'cesium';
import { detectAllClashes } from '../../../utils/clashDetection';
import { parseIfcFileForBoundingBoxes } from '../../../utils/ifcParser';

const ANCHOR_LON = 71.9269;
const ANCHOR_LAT = 27.0238;
const ANCHOR_ALT = 250;
const DEMO_OFFSET_X = 6.0;

// Meter → degree helpers
const LAT_RAD = ANCHOR_LAT * (Math.PI / 180);
const MPD_LAT = 111320;
const MPD_LON = 111320 * Math.cos(LAT_RAD);

// Compute the AABB overlap volume between two bounding boxes
function overlapVolume(bbA, bbB) {
    const ox = Math.min(bbA.max.x, bbB.max.x) - Math.max(bbA.min.x, bbB.min.x);
    const oy = Math.min(bbA.max.y, bbB.max.y) - Math.max(bbA.min.y, bbB.min.y);
    const oz = Math.min(bbA.max.z, bbB.max.z) - Math.max(bbA.min.z, bbB.min.z);
    if (ox <= 0 || oy <= 0 || oz <= 0) return 0;
    return ox * oy * oz;
}

function bbDims(bb) {
    return {
        w: Math.abs(bb.max.x - bb.min.x).toFixed(2),
        d: Math.abs(bb.max.y - bb.min.y).toFixed(2),
        h: Math.abs(bb.max.z - bb.min.z).toFixed(2),
    };
}

function severity(vol) {
    if (vol > 2) return { label: 'CRITICAL', color: '#ff2020' };
    if (vol > 0.5) return { label: 'MAJOR', color: '#ff8800' };
    if (vol > 0.1) return { label: 'MINOR', color: '#ffcc00' };
    return { label: 'TRIVIAL', color: '#44dd88' };
}

const ClashDetectionPanel = ({ isVisible, onClose, onClashesFound, viewerRef }) => {
    const [clashingPairs, setClashingPairs] = useState([]);
    const [allElements, setAllElements] = useState({ a: [], b: [] });
    const [isRunning, setIsRunning] = useState(false);
    const [status, setStatus] = useState('');
    const [modelA, setModelA] = useState('sample1.ifc');
    const [modelB, setModelB] = useState('sample2.ifc');
    const [selectedPair, setSelectedPair] = useState(null);

    const drawnEntitiesRef = useRef([]);
    const entityMapRef = useRef({}); // id → entity
    const highlightEntitiesRef = useRef([]); // temp highlight entities

    const clearEntities = () => {
        if (!viewerRef?.current) return;
        drawnEntitiesRef.current.forEach(e => { try { viewerRef.current.entities.remove(e); } catch (_) { } });
        drawnEntitiesRef.current = [];
        entityMapRef.current = {};
        clearHighlight();
    };

    const clearHighlight = () => {
        if (!viewerRef?.current) return;
        highlightEntitiesRef.current.forEach(e => { try { viewerRef.current.entities.remove(e); } catch (_) { } });
        highlightEntitiesRef.current = [];
    };

    useEffect(() => { return () => clearEntities(); }, []);

    // --- Run Analysis ---
    const handleRunClashDetection = async () => {
        setIsRunning(true);
        setClashingPairs([]);
        setSelectedPair(null);
        clearEntities();
        setStatus('Parsing IFC files...');

        try {
            const [rawA, rawBOrig] = await Promise.all([
                parseIfcFileForBoundingBoxes('/' + modelA),
                parseIfcFileForBoundingBoxes('/' + modelB)
            ]);

            setStatus(`Parsed — A: ${rawA.length} elements, B: ${rawBOrig.length} elements. Running AABB clash detection…`);

            // Shift Model B
            const rawB = rawBOrig.map(el => ({
                ...el,
                id: el.id + '_B',
                boundingBox: {
                    min: { x: el.boundingBox.min.x + DEMO_OFFSET_X, y: el.boundingBox.min.y, z: el.boundingBox.min.z },
                    max: { x: el.boundingBox.max.x + DEMO_OFFSET_X, y: el.boundingBox.max.y, z: el.boundingBox.max.z }
                }
            }));

            const pairs = detectAllClashes(rawA, rawB);
            // Enrich pairs with overlap volume
            const elemMapA = Object.fromEntries(rawA.map(e => [e.id, e]));
            const elemMapB = Object.fromEntries(rawB.map(e => [e.id, e]));
            const enriched = pairs.map(p => ({
                ...p,
                elemA: elemMapA[p.idA],
                elemB: elemMapB[p.idB],
                volume: overlapVolume(elemMapA[p.idA]?.boundingBox, elemMapB[p.idB]?.boundingBox)
            })).sort((a, b) => b.volume - a.volume); // most severe first

            setClashingPairs(enriched);
            setAllElements({ a: rawA, b: rawB });

            // Draw all entities
            if (viewerRef?.current) {
                const viewer = viewerRef.current;
                const clashingIds = new Set(enriched.flatMap(p => [p.idA, p.idB]));

                const addEntity = (el, color) => {
                    const bb = el.boundingBox;
                    const cx = (bb.min.x + bb.max.x) / 2;
                    const cy = (bb.min.y + bb.max.y) / 2;
                    const cz = (bb.min.z + bb.max.z) / 2;

                    const entity = viewer.entities.add({
                        position: Cesium.Cartesian3.fromDegrees(
                            ANCHOR_LON + cx / MPD_LON,
                            ANCHOR_LAT + cy / MPD_LAT,
                            ANCHOR_ALT + cz
                        ),
                        box: {
                            dimensions: new Cesium.Cartesian3(
                                Math.max(Math.abs(bb.max.x - bb.min.x), 0.2),
                                Math.max(Math.abs(bb.max.y - bb.min.y), 0.2),
                                Math.max(Math.abs(bb.max.z - bb.min.z), 0.2)
                            ),
                            material: color,
                            outline: true,
                            outlineColor: color.withAlpha(1.0)
                        }
                    });
                    drawnEntitiesRef.current.push(entity);
                    entityMapRef.current[el.id] = entity;
                };

                rawA.forEach(el => addEntity(el,
                    clashingIds.has(el.id) ? Cesium.Color.RED.withAlpha(0.75) : Cesium.Color.DODGERBLUE.withAlpha(0.55)
                ));
                rawB.forEach(el => addEntity(el,
                    clashingIds.has(el.id) ? Cesium.Color.RED.withAlpha(0.75) : Cesium.Color.LIMEGREEN.withAlpha(0.55)
                ));

                viewer.zoomTo(viewer.entities);
            }

            setStatus(`✅ Found ${enriched.length} clashes — click one to inspect`);
            if (onClashesFound) onClashesFound(enriched);

        } catch (err) {
            console.error(err);
            setStatus(`❌ Error: ${err.message}`);
        } finally {
            setIsRunning(false);
        }
    };

    // --- Reset selection: show all entities in original colours ---
    const handleReset = () => {
        setSelectedPair(null);
        clearHighlight();
        if (!viewerRef?.current) return;
        drawnEntitiesRef.current.forEach(e => { e.show = true; });
    };

    // --- Click a clash to inspect it: hide everything else ---
    const handleSelectClash = (pair) => {
        setSelectedPair(pair);
        clearHighlight();

        if (!viewerRef?.current || !pair.elemA || !pair.elemB) return;

        const idA = pair.elemA.id;
        const idB = pair.elemB.id;

        // Hide ALL entities first
        drawnEntitiesRef.current.forEach(e => { e.show = false; });

        // Show + highlight element A (orange)
        const entA = entityMapRef.current[idA];
        if (entA) {
            entA.show = true;
            entA.box.material = Cesium.Color.ORANGE.withAlpha(0.85);
            entA.box.outlineColor = new Cesium.ConstantProperty(Cesium.Color.YELLOW);
        }

        // Show + highlight element B (yellow-green)
        const entB = entityMapRef.current[idB];
        if (entB) {
            entB.show = true;
            entB.box.material = Cesium.Color.GOLD.withAlpha(0.85);
            entB.box.outlineColor = new Cesium.ConstantProperty(Cesium.Color.WHITE);
        }
    };

    if (!isVisible) return null;

    return (
        <div style={{
            position: 'absolute', top: '10px', left: '10px', width: '320px',
            backgroundColor: 'rgba(12, 14, 22, 0.97)', color: '#e0e0e0',
            padding: '16px', borderRadius: '12px', zIndex: 1000,
            boxShadow: '0 8px 32px rgba(0,0,0,0.7)',
            fontFamily: 'Inter, sans-serif', fontSize: '13px',
            border: '1px solid rgba(255,255,255,0.08)',
            maxHeight: '90vh', overflowY: 'auto'
        }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <span style={{ fontSize: '15px', fontWeight: 700, color: '#fff' }}>💥 Clash Detection</span>
                <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#888', cursor: 'pointer', fontSize: '18px' }}>×</button>
            </div>

            {/* Legend */}
            <div style={{ display: 'flex', gap: '10px', marginBottom: '12px', fontSize: '11px', color: '#999' }}>
                <span><span style={{ color: '#1E90FF' }}>■</span> A (safe)</span>
                <span><span style={{ color: '#32CD32' }}>■</span> B (safe)</span>
                <span><span style={{ color: '#ff3333' }}>■</span> Clash</span>
                <span><span style={{ color: '#FFA500' }}>■</span> Selected</span>
            </div>

            {/* Selectors */}
            {['A', 'B'].map(side => (
                <div key={side} style={{ marginBottom: '10px' }}>
                    <label style={{ display: 'block', marginBottom: '3px', color: '#888', fontSize: '11px' }}>
                        Domain {side} File:
                    </label>
                    <select
                        value={side === 'A' ? modelA : modelB}
                        onChange={e => side === 'A' ? setModelA(e.target.value) : setModelB(e.target.value)}
                        style={{ width: '100%', padding: '6px 8px', borderRadius: '5px', border: '1px solid #333', background: '#1a1a2e', color: '#fff' }}
                    >
                        <option value="sample1.ifc">sample1.ifc (Duplex Arch)</option>
                        <option value="sample2.ifc">sample2.ifc (Duplex MEP)</option>
                    </select>
                </div>
            ))}

            {/* Buttons row */}
            <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
                <button
                    onClick={handleRunClashDetection}
                    disabled={isRunning}
                    style={{
                        flex: 2, padding: '10px',
                        backgroundColor: isRunning ? '#1a1a2e' : '#1E90FF',
                        color: isRunning ? '#555' : '#fff',
                        border: '1px solid ' + (isRunning ? '#333' : '#1E90FF'),
                        borderRadius: '6px', cursor: isRunning ? 'not-allowed' : 'pointer',
                        fontWeight: 700, fontSize: '13px'
                    }}
                >{isRunning ? '⏳ Analysing...' : '▶  Run Analysis'}</button>

                {clashingPairs.length > 0 && (
                    <button
                        onClick={handleReset}
                        style={{
                            flex: 1, padding: '10px',
                            backgroundColor: '#1a1a2e',
                            color: selectedPair ? '#FFD700' : '#555',
                            border: '1px solid ' + (selectedPair ? '#FFD70066' : '#333'),
                            borderRadius: '6px', cursor: 'pointer',
                            fontWeight: 600, fontSize: '12px'
                        }}
                    >↺ Reset</button>
                )}
            </div>

            {status && <p style={{ fontSize: '11px', color: '#888', marginBottom: '10px', lineHeight: 1.5 }}>{status}</p>}

            {/* Selected Clash Detail Card */}
            {selectedPair && (() => {
                const vol = selectedPair.volume;
                const sev = severity(vol);
                const dimA = bbDims(selectedPair.elemA?.boundingBox);
                const dimB = bbDims(selectedPair.elemB?.boundingBox);
                const idA = selectedPair.idA.replace(/ifc-\d+-express-/, '');
                const idB = selectedPair.idB.replace(/ifc-\d+-express-/, '').replace(/_B$/, '');
                return (
                    <div style={{
                        background: 'rgba(255,60,60,0.08)', border: '1px solid rgba(255,60,60,0.3)',
                        borderRadius: '8px', padding: '12px', marginBottom: '12px'
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                            <span style={{ fontWeight: 700, color: '#fff', fontSize: '13px' }}>🔍 Clash Detail</span>
                            <span style={{
                                fontSize: '11px', fontWeight: 700, padding: '2px 8px',
                                borderRadius: '4px', backgroundColor: sev.color + '33', color: sev.color
                            }}>{sev.label}</span>
                        </div>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
                            <tbody>
                                <tr><td style={{ color: '#888', paddingBottom: '4px' }}>Element A (Domain A)</td><td style={{ color: '#6eb5ff', textAlign: 'right' }}>#{idA}</td></tr>
                                <tr><td style={{ color: '#888', paddingBottom: '4px' }}>Dimensions A</td><td style={{ color: '#aaa', textAlign: 'right' }}>{dimA.w}m × {dimA.d}m × {dimA.h}m</td></tr>
                                <tr><td style={{ color: '#888', paddingBottom: '4px' }}>Element B (Domain B)</td><td style={{ color: '#7dda58', textAlign: 'right' }}>#{idB}</td></tr>
                                <tr><td style={{ color: '#888', paddingBottom: '4px' }}>Dimensions B</td><td style={{ color: '#aaa', textAlign: 'right' }}>{dimB.w}m × {dimB.d}m × {dimB.h}m</td></tr>
                                <tr style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                                    <td style={{ color: '#888', paddingTop: '6px' }}>Overlap Volume</td>
                                    <td style={{ color: sev.color, textAlign: 'right', paddingTop: '6px', fontWeight: 700 }}>{vol.toFixed(3)} m³</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                );
            })()}

            {/* Clash List */}
            {clashingPairs.length > 0 && (
                <div>
                    <div style={{
                        padding: '6px 10px', backgroundColor: '#ff3b3b22',
                        borderRadius: '5px', borderLeft: '3px solid #ff3b3b',
                        color: '#ff7070', fontWeight: 600, marginBottom: '8px', fontSize: '12px'
                    }}>
                        ⚠️ {clashingPairs.length} clashes — click to inspect
                    </div>
                    <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
                        {clashingPairs.slice(0, 80).map((pair, idx) => {
                            const idA = pair.idA.replace(/ifc-\d+-express-/, '');
                            const idB = pair.idB.replace(/ifc-\d+-express-/, '').replace(/_B$/, '');
                            const sev = severity(pair.volume);
                            const isSelected = selectedPair?.idA === pair.idA && selectedPair?.idB === pair.idB;
                            return (
                                <div
                                    key={idx}
                                    onClick={() => handleSelectClash(pair)}
                                    style={{
                                        padding: '5px 8px', marginBottom: '3px',
                                        borderRadius: '5px', cursor: 'pointer',
                                        backgroundColor: isSelected ? 'rgba(255,215,0,0.15)' : 'rgba(255,50,50,0.06)',
                                        border: `1px solid ${isSelected ? '#FFD70066' : 'transparent'}`,
                                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                        transition: 'background 0.15s'
                                    }}
                                >
                                    <span style={{ color: '#ffa0a0', fontSize: '12px' }}>
                                        <span style={{ color: '#6eb5ff' }}>#{idA}</span>
                                        <span style={{ color: '#888' }}> ↔ </span>
                                        <span style={{ color: '#7dda58' }}>#{idB}</span>
                                    </span>
                                    <span style={{
                                        fontSize: '10px', padding: '1px 5px', borderRadius: '3px',
                                        backgroundColor: sev.color + '22', color: sev.color, fontWeight: 600
                                    }}>{sev.label}</span>
                                </div>
                            );
                        })}
                        {clashingPairs.length > 80 && (
                            <p style={{ color: '#555', fontSize: '11px', textAlign: 'center', marginTop: '4px' }}>
                                … and {clashingPairs.length - 80} more
                            </p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default ClashDetectionPanel;
