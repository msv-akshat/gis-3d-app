import React, { useState, useEffect, useRef } from 'react';
import * as Cesium from 'cesium';
import { detectClashesByDiscipline, DISCIPLINE_LABELS, DISCIPLINE_PAIRS } from '../../../utils/clashDetection';
import { parseIfcFileForBoundingBoxes } from '../../../utils/ifcParser';

// ─── Constants ────────────────────────────────────────────────────────────────
const ANCHOR_LON = 71.9269;
const ANCHOR_LAT = 27.0238;
const ANCHOR_ALT = 250;
const LAT_RAD = ANCHOR_LAT * (Math.PI / 180);
const MPD_LAT = 111320;
const MPD_LON = 111320 * Math.cos(LAT_RAD);

// Discipline → box color
const DISC_COLOR = {
    ARC: '#4a9eff',
    STR: '#4ade80',
    MEP: '#22d3ee',
    Unknown: '#888888',
};

// IFC files — pcert-federated.ifc is the recommended demo file (real public data, all 3 disciplines)
const IFC_FILES = [
    { value: 'pcert-federated.ifc', label: '🏆 pcert-federated.ifc  [ARC + STR + MEP — Real Public Data]' },
    { value: 'multi-discipline-demo.ifc', label: '⭐ multi-discipline-demo.ifc  [ARC + STR + MEP — Generated]' },
    { value: 'Building-Structural.ifc', label: 'Building-Structural.ifc  [ARC + STR]' },
    { value: 'sample1.ifc', label: 'sample1.ifc  [ARC + STR]' },
    { value: 'sample2.ifc', label: 'sample2.ifc  [ARC + STR]' },
];


function shortId(id) {
    return id.replace(/ifc-\d+-express-/, '#');
}

// ─── Component ────────────────────────────────────────────────────────────────
const ClashDetectionPanel = ({ isVisible, onClose, onClashesFound, viewerRef }) => {
    const [selectedFile, setSelectedFile] = useState('pcert-federated.ifc');
    const [isRunning, setIsRunning] = useState(false);
    const [status, setStatus] = useState('');
    const [result, setResult] = useState(null);
    const [activePairKey, setActivePairKey] = useState(null);
    const [selectedClash, setSelectedClash] = useState(null);
    const [disciplineStats, setDisciplineStats] = useState(null);

    const drawnRef = useRef([]);
    const entityMapRef = useRef({});

    // ── cleanup ────────────────────────────────────────────────────────────────
    const clearAll = () => {
        if (!viewerRef?.current) return;
        drawnRef.current.forEach(e => { try { viewerRef.current.entities.remove(e); } catch (_) { } });
        drawnRef.current = [];
        entityMapRef.current = {};
        setSelectedClash(null);
        setActivePairKey(null);
    };
    useEffect(() => clearAll, []);

    // ── Run analysis ───────────────────────────────────────────────────────────
    const handleRun = async () => {
        setIsRunning(true);
        setResult(null);
        setDisciplineStats(null);
        clearAll();
        setStatus('📂 Reading IFC file and extracting discipline elements…');

        try {
            // Parse the single IFC file — each element gets ifcClass + discipline
            const elements = await parseIfcFileForBoundingBoxes('/' + selectedFile);

            // Count per discipline
            const counts = elements.reduce((acc, el) => {
                acc[el.discipline] = (acc[el.discipline] || 0) + 1;
                return acc;
            }, {});
            setDisciplineStats({ total: elements.length, counts });

            const disciplineList = Object.entries(counts)
                .filter(([k]) => k !== 'Unknown')
                .map(([k, v]) => `${k}: ${v}`)
                .join(' · ');
            setStatus(`🔬 ${elements.length} elements parsed — ${disciplineList}. Running cross-discipline clash detection…`);

            // Detect clashes between discipline groups within this single file
            const clashResult = detectClashesByDiscipline(elements);
            setResult(clashResult);

            // ── Draw 3D boxes ──────────────────────────────────────────────────
            if (viewerRef?.current) {
                const viewer = viewerRef.current;
                const clashIds = new Set(clashResult.allClashes.flatMap(p => [p.idA, p.idB]));

                elements.forEach(el => {
                    const bb = el.boundingBox;
                    const cx = (bb.min.x + bb.max.x) / 2;
                    const cy = (bb.min.y + bb.max.y) / 2;
                    const cz = (bb.min.z + bb.max.z) / 2;
                    const base = DISC_COLOR[el.discipline] || DISC_COLOR.Unknown;
                    const color = clashIds.has(el.id)
                        ? Cesium.Color.RED.withAlpha(0.80)
                        : Cesium.Color.fromCssColorString(base).withAlpha(0.50);

                    const entity = viewer.entities.add({
                        position: Cesium.Cartesian3.fromDegrees(
                            ANCHOR_LON + cx / MPD_LON,
                            ANCHOR_LAT + cy / MPD_LAT,
                            ANCHOR_ALT + cz
                        ),
                        box: {
                            dimensions: new Cesium.Cartesian3(
                                Math.max(Math.abs(bb.max.x - bb.min.x), 0.15),
                                Math.max(Math.abs(bb.max.y - bb.min.y), 0.15),
                                Math.max(Math.abs(bb.max.z - bb.min.z), 0.15)
                            ),
                            material: color,
                            outline: true,
                            outlineColor: color.withAlpha(1.0)
                        }
                    });
                    drawnRef.current.push(entity);
                    entityMapRef.current[el.id] = entity;
                });

                viewer.zoomTo(viewer.entities);
            }

            const total = clashResult.summary.total;
            setStatus(`✅ ${total} clash${total !== 1 ? 'es' : ''} found — click a discipline pair to inspect`);
            if (onClashesFound) onClashesFound(clashResult.allClashes);

        } catch (err) {
            console.error(err);
            setStatus(`❌ ${err.message}`);
        } finally {
            setIsRunning(false);
        }
    };

    // ── Reset ─────────────────────────────────────────────────────────────────
    const handleReset = () => {
        setSelectedClash(null);
        setActivePairKey(null);
        drawnRef.current.forEach(e => { e.show = true; });
    };

    // ── Select clash ───────────────────────────────────────────────────────────
    const handleSelectClash = (clash) => {
        setSelectedClash(clash);
        drawnRef.current.forEach(e => { e.show = false; });

        const entA = entityMapRef.current[clash.idA];
        const entB = entityMapRef.current[clash.idB];
        if (entA) { entA.show = true; entA.box.material = Cesium.Color.ORANGE.withAlpha(0.9); entA.box.outlineColor = new Cesium.ConstantProperty(Cesium.Color.YELLOW); }
        if (entB) { entB.show = true; entB.box.material = Cesium.Color.GOLD.withAlpha(0.9); entB.box.outlineColor = new Cesium.ConstantProperty(Cesium.Color.WHITE); }
        if (viewerRef?.current) viewerRef.current.zoomTo([entA, entB].filter(Boolean));
    };

    if (!isVisible) return null;

    const activePair = result?.byPair.find(p => `${p.a}-${p.b}` === activePairKey);
    const displayClashes = activePair?.clashes ?? result?.allClashes ?? [];

    // ─── Render ────────────────────────────────────────────────────────────────
    return (
        <div style={{
            position: 'absolute', top: '10px', left: '10px', width: '340px',
            backgroundColor: 'rgba(8,10,20,0.97)', color: '#e0e0e0',
            padding: '16px', borderRadius: '14px', zIndex: 1000,
            boxShadow: '0 8px 40px rgba(0,0,0,0.8)',
            fontFamily: 'Inter, sans-serif', fontSize: '13px',
            border: '1px solid rgba(255,255,255,0.08)',
            maxHeight: '92vh', overflowY: 'auto'
        }}>
            {/* ── Header ─────────────────────────────────────────────────────── */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <span style={{ fontSize: '15px', fontWeight: 700, color: '#fff' }}>⚡ Clash Detection</span>
                <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#777', cursor: 'pointer', fontSize: '20px' }}>×</button>
            </div>

            {/* ── Concept note ───────────────────────────────────────────────── */}
            <div style={{ fontSize: '11px', color: '#666', lineHeight: 1.6, borderLeft: '2px solid #1E90FF', paddingLeft: 8, marginBottom: '14px' }}>
                Loads <strong style={{ color: '#aaa' }}>one IFC file</strong>, reads every element's discipline
                (Architecture / Structural / MEP), then detects where elements from
                different disciplines occupy the same 3D space.
            </div>

            {/* ── Discipline legend ──────────────────────────────────────────── */}
            <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap', fontSize: '11px' }}>
                {Object.entries(DISCIPLINE_LABELS).filter(([k]) => k !== 'Unknown').map(([k, info]) => (
                    <span key={k} style={{ display: 'flex', alignItems: 'center', gap: 3, color: info.color }}>
                        <span style={{ width: 10, height: 10, borderRadius: 2, background: info.color, display: 'inline-block' }} />
                        {info.label}
                    </span>
                ))}
                <span style={{ display: 'flex', alignItems: 'center', gap: 3, color: '#ff4444' }}>
                    <span style={{ width: 10, height: 10, borderRadius: 2, background: '#ff4444', display: 'inline-block' }} />
                    Clash
                </span>
            </div>

            {/* ── File selector ─────────────────────────────────────────────── */}
            <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', marginBottom: 4, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.8px', color: '#888' }}>
                    IFC File (single file — disciplines auto-detected)
                </label>
                <select
                    value={selectedFile}
                    onChange={e => { setSelectedFile(e.target.value); setResult(null); setDisciplineStats(null); clearAll(); setStatus(''); }}
                    style={{ width: '100%', padding: '7px 10px', borderRadius: 6, border: '1px solid #2a2a3e', background: '#0e1020', color: '#fff', fontSize: '12px' }}
                >
                    {IFC_FILES.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
                </select>
            </div>

            {/* ── Buttons ────────────────────────────────────────────────────── */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                <button
                    onClick={handleRun} disabled={isRunning}
                    style={{
                        flex: 2, padding: '10px',
                        backgroundColor: isRunning ? '#1a1a2e' : '#1E90FF',
                        color: isRunning ? '#555' : '#fff',
                        border: `1px solid ${isRunning ? '#333' : '#1E90FF'}`,
                        borderRadius: 7, cursor: isRunning ? 'not-allowed' : 'pointer',
                        fontWeight: 700, fontSize: '13px'
                    }}
                >{isRunning ? '⏳ Analysing…' : '▶ Run Analysis'}</button>

                {result && (
                    <button onClick={handleReset} style={{
                        flex: 1, padding: '10px', backgroundColor: '#1a1a2e',
                        color: selectedClash ? '#FFD700' : '#666',
                        border: `1px solid ${selectedClash ? '#FFD70044' : '#2a2a3e'}`,
                        borderRadius: 7, cursor: 'pointer', fontWeight: 600, fontSize: '12px'
                    }}>↺ Reset</button>
                )}
            </div>

            {/* ── Status ────────────────────────────────────────────────────── */}
            {status && <p style={{ fontSize: '11px', color: '#888', marginBottom: 12, lineHeight: 1.6 }}>{status}</p>}

            {/* ── Discipline breakdown card ──────────────────────────────────── */}
            {disciplineStats && (
                <div style={{ background: 'rgba(30,144,255,0.07)', border: '1px solid rgba(30,144,255,0.18)', borderRadius: 9, padding: 12, marginBottom: 14 }}>
                    <div style={{ fontSize: '11px', color: '#888', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 }}>
                        Elements in this file
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {Object.entries(disciplineStats.counts).map(([disc, count]) => (
                            <div key={disc} style={{ textAlign: 'center', flex: 1 }}>
                                <div style={{ fontSize: '18px', fontWeight: 700, color: DISC_COLOR[disc] || '#888' }}>{count}</div>
                                <div style={{ fontSize: '10px', color: '#666' }}>{disc}</div>
                            </div>
                        ))}
                        <div style={{ textAlign: 'center', flex: 1 }}>
                            <div style={{ fontSize: '18px', fontWeight: 700, color: '#aaa' }}>{disciplineStats.total}</div>
                            <div style={{ fontSize: '10px', color: '#666' }}>Total</div>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Clash Summary Table (by discipline pair) ──────────────────── */}
            {result && (
                <div style={{ marginBottom: 14 }}>
                    <div style={{ fontSize: '11px', color: '#888', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 }}>
                        Clashes by Discipline Pair
                    </div>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                        <thead>
                            <tr style={{ borderBottom: '1px solid #1e2030' }}>
                                <th style={{ textAlign: 'left', padding: '4px 6px', color: '#555', fontWeight: 500 }}>Pair</th>
                                <th style={{ textAlign: 'right', padding: '4px 6px', color: '#555', fontWeight: 500 }}>Clashes</th>
                                <th style={{ width: 24 }} />
                            </tr>
                        </thead>
                        <tbody>
                            {result.byPair.map(pair => {
                                const key = `${pair.a}-${pair.b}`;
                                const colA = DISC_COLOR[pair.a] || '#888';
                                const colB = DISC_COLOR[pair.b] || '#888';
                                const isActive = activePairKey === key;
                                const count = pair.clashes.length;
                                return (
                                    <tr key={key}
                                        onClick={() => count > 0 && setActivePairKey(isActive ? null : key)}
                                        style={{
                                            cursor: count > 0 ? 'pointer' : 'default',
                                            backgroundColor: isActive ? 'rgba(255,215,0,0.07)' : 'transparent',
                                            borderBottom: '1px solid #12142a', transition: 'background 0.15s'
                                        }}
                                    >
                                        <td style={{ padding: '7px 6px' }}>
                                            <span style={{ color: colA, fontWeight: 700 }}>{pair.a}</span>
                                            <span style={{ color: '#444' }}> ↔ </span>
                                            <span style={{ color: colB, fontWeight: 700 }}>{pair.b}</span>
                                        </td>
                                        <td style={{ textAlign: 'right', padding: '7px 6px', fontWeight: 700, color: count > 0 ? '#ff6060' : '#4ade80' }}>{count}</td>
                                        <td style={{ textAlign: 'center', color: isActive ? '#FFD700' : '#444', fontSize: '11px' }}>
                                            {count > 0 ? (isActive ? '▼' : '▶') : '—'}
                                        </td>
                                    </tr>
                                );
                            })}
                            <tr style={{ borderTop: '1px solid #2a2a3e' }}>
                                <td style={{ padding: '7px 6px', color: '#777', fontSize: '12px' }}>Total</td>
                                <td style={{ textAlign: 'right', padding: '7px 6px', fontWeight: 700, color: result.summary.total > 0 ? '#ff6060' : '#4ade80' }}>
                                    {result.summary.total}
                                </td>
                                <td />
                            </tr>
                        </tbody>
                    </table>
                </div>
            )}

            {/* ── Selected Clash Detail ─────────────────────────────────────── */}
            {selectedClash && (() => {
                const sev = selectedClash.severity;
                const colA = DISC_COLOR[selectedClash.disciplineA] || '#888';
                const colB = DISC_COLOR[selectedClash.disciplineB] || '#888';
                return (
                    <div style={{ background: 'rgba(255,60,60,0.07)', border: '1px solid rgba(255,60,60,0.25)', borderRadius: 9, padding: 12, marginBottom: 12 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                            <span style={{ fontWeight: 700, color: '#fff', fontSize: '13px' }}>🔍 Clash Detail</span>
                            <span style={{ fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: 4, background: sev.color + '25', color: sev.color }}>{sev.label}</span>
                        </div>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
                            <tbody>
                                <tr>
                                    <td style={{ color: '#666', paddingBottom: 4 }}>Element A ({selectedClash.disciplineA})</td>
                                    <td style={{ color: colA, textAlign: 'right', fontWeight: 600 }}>{selectedClash.elemA?.ifcClass ?? '?'} {shortId(selectedClash.idA)}</td>
                                </tr>
                                <tr>
                                    <td style={{ color: '#666', paddingBottom: 4 }}>Element B ({selectedClash.disciplineB})</td>
                                    <td style={{ color: colB, textAlign: 'right', fontWeight: 600 }}>{selectedClash.elemB?.ifcClass ?? '?'} {shortId(selectedClash.idB)}</td>
                                </tr>
                                <tr style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                                    <td style={{ color: '#666', paddingTop: 6 }}>Overlap Volume</td>
                                    <td style={{ color: sev.color, textAlign: 'right', paddingTop: 6, fontWeight: 700 }}>{selectedClash.volume.toFixed(3)} m³</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                );
            })()}

            {/* ── Clash List ────────────────────────────────────────────────── */}
            {displayClashes.length > 0 && (
                <div>
                    <div style={{ fontSize: '11px', color: '#888', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 }}>
                        {activePairKey ? `${activePairKey.replace('-', ' ↔ ')} — ${displayClashes.length} clashes` : `All ${displayClashes.length} clashes`}
                    </div>
                    <div style={{ background: '#ff3b3b18', borderRadius: 5, borderLeft: '3px solid #ff3b3b', color: '#ff7070', fontWeight: 600, marginBottom: 8, fontSize: '12px', padding: '6px 10px' }}>
                        ⚠️ Click a row to zoom in
                    </div>
                    <div style={{ maxHeight: '230px', overflowY: 'auto' }}>
                        {displayClashes.slice(0, 100).map((c, idx) => {
                            const isSelected = selectedClash?.idA === c.idA && selectedClash?.idB === c.idB;
                            const sev = c.severity;
                            const colA = DISC_COLOR[c.disciplineA] || '#888';
                            const colB = DISC_COLOR[c.disciplineB] || '#888';
                            return (
                                <div key={idx} onClick={() => handleSelectClash(c)} style={{
                                    padding: '6px 8px', marginBottom: 3, borderRadius: 6, cursor: 'pointer',
                                    background: isSelected ? 'rgba(255,215,0,0.12)' : 'rgba(255,50,50,0.05)',
                                    border: `1px solid ${isSelected ? '#FFD70055' : 'transparent'}`,
                                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                    transition: 'background 0.15s'
                                }}>
                                    <span style={{ fontSize: '11px', lineHeight: 1.6 }}>
                                        <span style={{ color: colA, fontWeight: 600 }}>{c.elemA?.ifcClass ?? '?'}</span>
                                        <span style={{ color: '#444' }}> ↔ </span>
                                        <span style={{ color: colB, fontWeight: 600 }}>{c.elemB?.ifcClass ?? '?'}</span>
                                        <br />
                                        <span style={{ color: '#555', fontSize: '10px' }}>{shortId(c.idA)} ↔ {shortId(c.idB)}</span>
                                    </span>
                                    <span style={{ fontSize: '10px', padding: '2px 6px', borderRadius: 4, background: sev.color + '22', color: sev.color, fontWeight: 700, whiteSpace: 'nowrap', marginLeft: 6 }}>
                                        {sev.label}
                                    </span>
                                </div>
                            );
                        })}
                        {displayClashes.length > 100 && (
                            <p style={{ color: '#444', fontSize: '11px', textAlign: 'center', marginTop: 4 }}>… and {displayClashes.length - 100} more</p>
                        )}
                    </div>
                </div>
            )}

            {/* ── Empty state ────────────────────────────────────────────────── */}
            {result && result.summary.total === 0 && (
                <div style={{ textAlign: 'center', padding: '20px 0', color: '#4ade80', fontSize: '13px' }}>
                    ✅ No clashes detected between disciplines in this file.
                </div>
            )}
        </div>
    );
};

export default ClashDetectionPanel;
