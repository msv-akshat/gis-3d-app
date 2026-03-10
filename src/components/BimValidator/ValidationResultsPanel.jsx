import React, { useState } from 'react';
import { exportToJSON, exportToHTML, exportToExcel } from '../../utils/exportUtils';
import './styles/ValidationResultsPanel.css';
import { DISCIPLINE_LABELS } from '../../utils/clashDetection';

const DISC_COLOR = {
    ARC: '#4a9eff',
    STR: '#4ade80',
    MEP: '#22d3ee',
    Unknown: '#888',
};

const SEV_COLOR = {
    CRITICAL: '#ff2020',
    MAJOR: '#ff8800',
    MINOR: '#ffcc00',
    TRIVIAL: '#44dd88',
};

function shortId(id) {
    return id.replace(/ifc-\d+-express-/, '#');
}

const ValidationResultsPanel = ({ file, onClose }) => {
    const [activeTab, setActiveTab] = useState('classes');

    if (!file || !file.validationReport) return null;

    const { validationReport, clashReport, name: fileName } = file;
    const { classSummary = {}, total = 0, passed = 0, failed = 0, failedElements = [] } = validationReport;
    const allClashes = clashReport?.allClashes || [];
    const byPair = clashReport?.byPair || [];
    const passRate = total > 0 ? Math.round((passed / total) * 100) : 0;

    const baseName = fileName.replace(/\.ifc$/i, '');

    const doExport = (type) => {
        const suffix = `${baseName}-validation`;
        if (type === 'json') exportToJSON(validationReport, clashReport, `${suffix}.json`);
        if (type === 'html') exportToHTML(validationReport, clashReport, `${suffix}.html`);
        if (type === 'excel') exportToExcel(validationReport, clashReport, `${suffix}.xlsx`);
    };

    return (
        <div className="results-panel">
            {/* Header */}
            <div className="results-header">
                <div className="results-header-left">
                    <span className="results-icon">📊</span>
                    <div>
                        <div className="results-title">Validation Results</div>
                        <div className="results-filename">{fileName}</div>
                    </div>
                </div>
                <button className="results-close" onClick={onClose}>✕</button>
            </div>

            {/* Overview Stats */}
            <div className="results-stats">
                <div className="results-stat">
                    <div className="results-stat-val" style={{ color: '#60a5fa' }}>{total}</div>
                    <div className="results-stat-lbl">Total</div>
                </div>
                <div className="results-stat">
                    <div className="results-stat-val" style={{ color: '#4ade80' }}>{passed}</div>
                    <div className="results-stat-lbl">Passed</div>
                </div>
                <div className="results-stat">
                    <div className="results-stat-val" style={{ color: '#f87171' }}>{failed}</div>
                    <div className="results-stat-lbl">Failed</div>
                </div>
                <div className="results-stat">
                    <div className="results-stat-val" style={{ color: '#fb923c' }}>{allClashes.length}</div>
                    <div className="results-stat-lbl">Clashes</div>
                </div>
                <div className="results-stat">
                    <div className="results-stat-val" style={{ color: passRate >= 80 ? '#4ade80' : '#f87171' }}>{passRate}%</div>
                    <div className="results-stat-lbl">Pass Rate</div>
                </div>
            </div>

            {/* Pass rate bar */}
            <div className="results-progress-bar">
                <div
                    className="results-progress-fill"
                    style={{
                        width: `${passRate}%`,
                        background: passRate >= 80 ? '#4ade80' : passRate >= 50 ? '#f59e0b' : '#f87171'
                    }}
                />
            </div>

            {/* Tabs */}
            <div className="results-tabs">
                {['classes', 'validation', 'clashes'].map(tab => (
                    <button
                        key={tab}
                        className={`results-tab ${activeTab === tab ? 'active' : ''}`}
                        onClick={() => setActiveTab(tab)}
                    >
                        {tab === 'classes' && '📋 Classes'}
                        {tab === 'validation' && '✅ Validation'}
                        {tab === 'clashes' && `⚡ Clashes (${allClashes.length})`}
                    </button>
                ))}
            </div>

            {/* Tab Content */}
            <div className="results-content">
                {/* ── Classes Tab ─────────────────────────────────────────── */}
                {activeTab === 'classes' && (
                    <div className="results-classes">
                        <table className="results-table">
                            <thead>
                                <tr>
                                    <th>IFC Class</th>
                                    <th style={{ textAlign: 'right' }}>Total</th>
                                    <th style={{ textAlign: 'right' }}>Passed</th>
                                    <th style={{ textAlign: 'right' }}>Failed</th>
                                </tr>
                            </thead>
                            <tbody>
                                {Object.entries(classSummary)
                                    .sort((a, b) => b[1].total - a[1].total)
                                    .map(([cls, s]) => (
                                        <tr key={cls}>
                                            <td className="results-class-name">{cls}</td>
                                            <td style={{ textAlign: 'right' }}>{s.total}</td>
                                            <td style={{ textAlign: 'right', color: '#4ade80' }}>{s.passed}</td>
                                            <td style={{ textAlign: 'right', color: s.failed > 0 ? '#f87171' : '#4ade80' }}>{s.failed}</td>
                                        </tr>
                                    ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* ── Validation Tab ──────────────────────────────────────── */}
                {activeTab === 'validation' && (
                    <div className="results-validation">
                        <div className="validation-flags">
                            <div className="validation-flag">
                                <span>Units consistent</span>
                                <span style={{ color: validationReport.unitsConsistent ? '#4ade80' : '#f87171' }}>
                                    {validationReport.unitsConsistent ? '✅' : '❌'}
                                </span>
                            </div>
                            <div className="validation-flag">
                                <span>Has CRS / IfcSite geo-coords</span>
                                <span style={{ color: file.siteCoords ? '#4ade80' : '#f87171' }}>
                                    {file.siteCoords ? '✅' : '❌'}
                                </span>
                            </div>
                        </div>

                        {failedElements.length > 0 ? (
                            <>
                                <div className="results-section-title">
                                    ❌ Failed Elements ({failedElements.length})
                                </div>
                                <div className="results-failed-list">
                                    {failedElements.map((el, i) => (
                                        <div key={i} className="results-failed-item">
                                            <span className="failed-id">{el.id}</span>
                                            <span className="failed-class">{el.className}</span>
                                            <span className="failed-reason">Missing props</span>
                                        </div>
                                    ))}
                                </div>
                            </>
                        ) : (
                            <div className="results-empty">✅ All elements have required properties.</div>
                        )}
                    </div>
                )}

                {/* ── Clashes Tab ─────────────────────────────────────────── */}
                {activeTab === 'clashes' && (
                    <div className="results-clashes">
                        {/* Discipline pair summary */}
                        <table className="results-table" style={{ marginBottom: 12 }}>
                            <thead>
                                <tr>
                                    <th>Discipline Pair</th>
                                    <th style={{ textAlign: 'right' }}>Clashes</th>
                                </tr>
                            </thead>
                            <tbody>
                                {byPair.map(pair => (
                                    <tr key={`${pair.a}-${pair.b}`}>
                                        <td>
                                            <span style={{ color: DISC_COLOR[pair.a] || '#888', fontWeight: 700 }}>{pair.a}</span>
                                            <span style={{ color: '#555' }}> ↔ </span>
                                            <span style={{ color: DISC_COLOR[pair.b] || '#888', fontWeight: 700 }}>{pair.b}</span>
                                        </td>
                                        <td style={{ textAlign: 'right', color: pair.clashes.length > 0 ? '#f87171' : '#4ade80', fontWeight: 700 }}>
                                            {pair.clashes.length}
                                        </td>
                                    </tr>
                                ))}
                                <tr style={{ borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                                    <td style={{ color: '#94a3b8', fontWeight: 600 }}>Total</td>
                                    <td style={{ textAlign: 'right', fontWeight: 700, color: allClashes.length > 0 ? '#f87171' : '#4ade80' }}>
                                        {allClashes.length}
                                    </td>
                                </tr>
                            </tbody>
                        </table>

                        {/* Clash list */}
                        {allClashes.length > 0 ? (
                            <div className="clash-list">
                                <div className="results-section-title">All Clashes</div>
                                {allClashes.slice(0, 150).map((c, i) => (
                                    <div key={i} className="clash-row">
                                        <div className="clash-elements">
                                            <span style={{ color: DISC_COLOR[c.disciplineA] || '#888' }}>{c.elemA?.ifcClass ?? '?'}</span>
                                            <span style={{ color: '#555' }}> ↔ </span>
                                            <span style={{ color: DISC_COLOR[c.disciplineB] || '#888' }}>{c.elemB?.ifcClass ?? '?'}</span>
                                        </div>
                                        <div className="clash-ids">{shortId(c.idA)} ↔ {shortId(c.idB)}</div>
                                        <div className="clash-meta">
                                            <span className="clash-vol">{c.volume?.toFixed(3)} m³</span>
                                            <span
                                                className="clash-severity"
                                                style={{
                                                    color: SEV_COLOR[c.severity?.label] || '#44dd88',
                                                    background: (SEV_COLOR[c.severity?.label] || '#44dd88') + '22',
                                                }}
                                            >
                                                {c.severity?.label}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                                {allClashes.length > 150 && (
                                    <div className="clash-overflow">…and {allClashes.length - 150} more clashes</div>
                                )}
                            </div>
                        ) : (
                            <div className="results-empty">✅ No cross-discipline clashes detected.</div>
                        )}
                    </div>
                )}
            </div>

            {/* Export Bar */}
            <div className="results-export-bar">
                <span className="results-export-label">Export:</span>
                <button className="export-btn export-json" onClick={() => doExport('json')}>📄 JSON</button>
                <button className="export-btn export-html" onClick={() => doExport('html')}>🌐 HTML</button>
                <button className="export-btn export-excel" onClick={() => doExport('excel')}>📊 Excel</button>
            </div>
        </div>
    );
};

export default ValidationResultsPanel;
