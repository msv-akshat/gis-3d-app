import React, { useState } from 'react';
import { exportToJSON, exportToHTML, exportToExcel } from '../../utils/exportUtils';
import { buildRuleEntityMap } from '../../hooks/useBimFiles';
import './styles/ValidationResultsPanel.css';
import ExportDialog from './ExportDialog';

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

const ALL_SEVERITIES = ['CRITICAL', 'MAJOR', 'MINOR', 'TRIVIAL'];

function shortId(id) {
    return id.replace(/ifc-\d+-express-/, '#');
}

const ValidationResultsPanel = ({ file, onClose, viewerSelection, isolateSelection, onSelectEntityIds, onSelectRuleEntities, onSelectClashEntities, onToggleIsolation }) => {
    const [clashFilter, setClashFilter] = useState('ALL');
    const [ruleFilter, setRuleFilter] = useState('ALL');
    const [exportOpen, setExportOpen] = useState(false);
    const [activeTab, setActiveTab] = useState('analysis');

    if (!file || !file.validationReport) return null;

    const { validationReport, clashReport, name: fileName } = file;
    const { classSummary = {}, total = 0, passed = 0, failed = 0, failedElements = [] } = validationReport;
    const allRuleResults = validationReport?.ruleResults || [];
    const allClashes = clashReport?.allClashes || [];
    const byPair = clashReport?.byPair || [];
    const routeStatus = file?.route?.routedTo || 'Pending';
    const routeReason = file?.route?.reason || 'Route details are not available';
    const failedRulesCount = validationReport?.compliance?.failedRules || 0;
    const passedRulesCount = validationReport?.compliance?.passedRules || 0;
    const totalRulesCount = validationReport?.compliance?.totalRules || allRuleResults.length;
    const passRate = total > 0 ? Math.round((passed / total) * 100) : 0;
    const ruleEntityMap = buildRuleEntityMap(file);

    const categorySummary = allRuleResults.reduce((accumulator, rule) => {
        const category = rule.category || 'Uncategorized';
        if (!accumulator[category]) {
            accumulator[category] = { total: 0, pass: 0, fail: 0 };
        }

        accumulator[category].total += 1;
        if (rule.status === 'PASS') accumulator[category].pass += 1;
        if (rule.status === 'FAIL') accumulator[category].fail += 1;
        return accumulator;
    }, {});

    const disciplinePairSummary = byPair.map((pair) => {
        const severity = ALL_SEVERITIES.reduce((accumulator, level) => {
            accumulator[level] = (pair.clashes || []).filter((entry) => entry.severity?.label === level).length;
            return accumulator;
        }, {});

        return {
            ...pair,
            severity,
        };
    });

    const baseName = fileName.replace(/\.(ifc|rvt)$/i, '');

    const doExport = (type) => {
        const suffix = `${baseName}-validation`;
        if (type === 'json') exportToJSON(validationReport, clashReport, `${suffix}.json`);
        if (type === 'html') exportToHTML(validationReport, clashReport, `${suffix}.html`);
        if (type === 'excel') exportToExcel(validationReport, clashReport, `${suffix}.xlsx`);
    };
    const filteredClashes = clashFilter === 'ALL'
        ? allClashes
        : allClashes.filter((c) => c.severity?.label === clashFilter);

    const filteredRules = ruleFilter === 'ALL'
        ? allRuleResults
        : allRuleResults.filter((r) => r.status === ruleFilter);

    const selectionIds = new Set(viewerSelection?.entityIds || []);
    const hasSelection = selectionIds.size > 0;

    const rowMatchesSelection = (entityIds) => entityIds.some((entityId) => selectionIds.has(entityId));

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

            <div className="results-toolbar">
                <div className="results-toolbar__label">
                    {viewerSelection?.label || 'Select a rule failure or clash to highlight it in 3D.'}
                </div>
                <button className="results-toolbar__button" onClick={onToggleIsolation} disabled={!hasSelection}>
                    {isolateSelection ? 'Show Full Model' : 'Isolate Selection'}
                </button>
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
                {['analysis', 'classes', 'validation', 'clashes', 'rules'].map(tab => (
                    <button
                        key={tab}
                        className={`results-tab ${activeTab === tab ? 'active' : ''}`}
                        onClick={() => setActiveTab(tab)}
                    >
                        {tab === 'analysis' && '🧭 Analysis'}
                        {tab === 'classes' && '📋 Classes'}
                        {tab === 'validation' && '✅ Validation'}
                        {tab === 'clashes' && `⚡ Clashes (${allClashes.length})`}
                        {tab === 'rules' && `🧩 Rules (${allRuleResults.length})`}
                    </button>
                ))}
            </div>

            {/* Tab Content */}
            <div className="results-content">
                {activeTab === 'analysis' && (
                    <div className="results-analysis">
                        <div className="results-section-title">Route Analysis</div>
                        <div className="analysis-route-card">
                            <div className="analysis-route-row">
                                <span>Final Route</span>
                                <span className={`analysis-route-badge ${routeStatus === 'Approved' ? 'ok' : routeStatus === 'Rejected' ? 'bad' : 'pending'}`}>
                                    {routeStatus}
                                </span>
                            </div>
                            <div className="analysis-route-reason">{routeReason}</div>
                            <div className="analysis-route-metrics">
                                <div><strong>{failedRulesCount}</strong> failed rule(s)</div>
                                <div><strong>{allClashes.length}</strong> clash(es)</div>
                                <div><strong>{failedElements.length}</strong> failed element(s)</div>
                            </div>
                        </div>

                        <div className="results-section-title">Discipline-wise Clash Analysis</div>
                        <table className="results-table">
                            <thead>
                                <tr>
                                    <th>Pair</th>
                                    <th style={{ textAlign: 'right' }}>Total</th>
                                    <th style={{ textAlign: 'right' }}>Critical</th>
                                    <th style={{ textAlign: 'right' }}>Major</th>
                                    <th style={{ textAlign: 'right' }}>Minor</th>
                                    <th style={{ textAlign: 'right' }}>Trivial</th>
                                </tr>
                            </thead>
                            <tbody>
                                {disciplinePairSummary.map((pair) => (
                                    <tr key={`analysis-${pair.a}-${pair.b}`}>
                                        <td>
                                            <span style={{ color: DISC_COLOR[pair.a] || '#888', fontWeight: 700 }}>{pair.a}</span>
                                            <span style={{ color: '#555' }}> ↔ </span>
                                            <span style={{ color: DISC_COLOR[pair.b] || '#888', fontWeight: 700 }}>{pair.b}</span>
                                        </td>
                                        <td style={{ textAlign: 'right', fontWeight: 700 }}>{pair.clashes.length}</td>
                                        <td style={{ textAlign: 'right', color: SEV_COLOR.CRITICAL }}>{pair.severity.CRITICAL}</td>
                                        <td style={{ textAlign: 'right', color: SEV_COLOR.MAJOR }}>{pair.severity.MAJOR}</td>
                                        <td style={{ textAlign: 'right', color: SEV_COLOR.MINOR }}>{pair.severity.MINOR}</td>
                                        <td style={{ textAlign: 'right', color: SEV_COLOR.TRIVIAL }}>{pair.severity.TRIVIAL}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>

                        <div className="results-section-title">Rule Analysis</div>
                        <div className="analysis-rule-counters">
                            <div className="analysis-rule-counter">
                                <span>Total Rules</span>
                                <strong>{totalRulesCount}</strong>
                            </div>
                            <div className="analysis-rule-counter ok">
                                <span>Passed</span>
                                <strong>{passedRulesCount}</strong>
                            </div>
                            <div className="analysis-rule-counter bad">
                                <span>Failed</span>
                                <strong>{failedRulesCount}</strong>
                            </div>
                        </div>

                        <table className="results-table" style={{ marginTop: 10 }}>
                            <thead>
                                <tr>
                                    <th>Category</th>
                                    <th style={{ textAlign: 'right' }}>Total</th>
                                    <th style={{ textAlign: 'right' }}>Pass</th>
                                    <th style={{ textAlign: 'right' }}>Fail</th>
                                    <th style={{ textAlign: 'right' }}>Fail %</th>
                                </tr>
                            </thead>
                            <tbody>
                                {Object.entries(categorySummary).map(([category, summary]) => {
                                    const failRate = summary.total > 0 ? Math.round((summary.fail / summary.total) * 100) : 0;
                                    return (
                                        <tr key={`category-${category}`}>
                                            <td>{category}</td>
                                            <td style={{ textAlign: 'right' }}>{summary.total}</td>
                                            <td style={{ textAlign: 'right', color: '#4ade80' }}>{summary.pass}</td>
                                            <td style={{ textAlign: 'right', color: summary.fail > 0 ? '#f87171' : '#4ade80' }}>{summary.fail}</td>
                                            <td style={{ textAlign: 'right', color: failRate > 0 ? '#f87171' : '#4ade80' }}>{failRate}%</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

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
                                        <button
                                            key={`${el.id}-${i}`}
                                            type="button"
                                            className={`results-failed-item ${rowMatchesSelection([el.id]) ? 'active' : ''}`}
                                            onClick={() => onSelectEntityIds?.([el.id], 'FAIL', `${el.className} validation issue`)}
                                        >
                                            <span className="failed-id">{el.id}</span>
                                            <span className="failed-class">{el.className}</span>
                                            <span className="failed-reason">Missing props</span>
                                        </button>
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
                        <div style={{ marginBottom: 10, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 12, color: '#94a3b8' }}>Filter:</span>
                            {['ALL', 'CRITICAL', 'MAJOR', 'MINOR', 'TRIVIAL'].map((f) => (
                                <button
                                    key={f}
                                    className="results-tab"
                                    style={{ padding: '4px 8px', fontSize: 11, opacity: clashFilter === f ? 1 : 0.7 }}
                                    onClick={() => setClashFilter(f)}
                                >
                                    {f}
                                </button>
                            ))}
                        </div>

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
                                    <td style={{ textAlign: 'right', fontWeight: 700, color: filteredClashes.length > 0 ? '#f87171' : '#4ade80' }}>
                                        {filteredClashes.length}
                                    </td>
                                </tr>
                            </tbody>
                        </table>

                        {/* Clash list */}
                        {filteredClashes.length > 0 ? (
                            <div className="clash-list">
                                <div className="results-section-title">All Clashes</div>
                                {filteredClashes.slice(0, 150).map((c, i) => {
                                    const isActive = rowMatchesSelection([c.idA, c.idB]);
                                    return (
                                    <div key={`${c.idA}-${c.idB}-${i}`} className={`clash-container ${isActive ? 'clash-container--active' : ''}`}>
                                        <button
                                            type="button"
                                            className={`clash-row ${isActive ? 'active clash-row--active' : ''}`}
                                            onClick={() => onSelectClashEntities?.(c)}
                                        >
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
                                        </button>
                                        {isActive && (
                                            <div className="expanded-details-box" style={{ margin: '0 4px 4px 4px' }}>
                                                <div className="detail-row">
                                                    <strong>Element A:</strong>
                                                    <span>{c.elemA?.name || 'Unknown'} <span style={{ color: '#64748b' }}>({c.elemA?.ifcClass || 'Unknown'})</span></span>
                                                </div>
                                                <div className="detail-row">
                                                    <strong>Element B:</strong>
                                                    <span>{c.elemB?.name || 'Unknown'} <span style={{ color: '#64748b' }}>({c.elemB?.ifcClass || 'Unknown'})</span></span>
                                                </div>
                                                <div className="detail-row">
                                                    <strong>Discipline Pair:</strong>
                                                    <span>{c.disciplineA} ↔ {c.disciplineB}</span>
                                                </div>
                                                <div className="detail-row">
                                                    <strong>Intersection Vol:</strong>
                                                    <span>{c.volume?.toFixed(3) || '0.000'} m³</span>
                                                </div>
                                                <div className="detail-row">
                                                    <strong>Severity:</strong>
                                                    <span style={{ color: SEV_COLOR[c.severity?.label] || '#44dd88', fontWeight: 'bold' }}>
                                                        {c.severity?.label}
                                                    </span>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )})}
                                {filteredClashes.length > 150 && (
                                    <div className="clash-overflow">…and {filteredClashes.length - 150} more clashes</div>
                                )}
                            </div>
                        ) : (
                            <div className="results-empty">✅ No cross-discipline clashes detected.</div>
                        )}
                    </div>
                )}

                {activeTab === 'rules' && (
                    <div className="results-rules">
                        <div className="results-rule-summary">
                            <span>Total: {totalRulesCount}</span>
                            <span style={{ color: '#4ade80' }}>Pass: {passedRulesCount}</span>
                            <span style={{ color: '#f87171' }}>Fail: {failedRulesCount}</span>
                        </div>

                        <div style={{ marginBottom: 10, display: 'flex', gap: 8, alignItems: 'center' }}>
                            <span style={{ fontSize: 12, color: '#94a3b8' }}>Filter:</span>
                            {['ALL', 'PASS', 'FAIL'].map((f) => (
                                <button
                                    key={f}
                                    className="results-tab"
                                    style={{ padding: '4px 8px', fontSize: 11, opacity: ruleFilter === f ? 1 : 0.7 }}
                                    onClick={() => setRuleFilter(f)}
                                >
                                    {f}
                                </button>
                            ))}
                        </div>

                        <table className="results-table">
                            <thead>
                                <tr>
                                    <th>Category</th>
                                    <th>Rule</th>
                                    <th>Status</th>
                                    <th>Notes</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredRules.map((rule) => {
                                    const ruleEntityIds = ruleEntityMap[rule.ruleId] || [];
                                    const isInteractive = rule.status === 'FAIL' && ruleEntityIds.length > 0;
                                    const isActive = isInteractive && rowMatchesSelection(ruleEntityIds);

                                    return (
                                    <React.Fragment key={rule.ruleId}>
                                        <tr
                                            className={`${isInteractive ? 'results-row-button' : ''} ${isActive ? 'results-row-button--active' : ''}`}
                                            onClick={isInteractive ? () => onSelectRuleEntities?.(rule) : undefined}
                                        >
                                            <td>{rule.category}</td>
                                            <td className="results-class-name">{rule.title}</td>
                                            <td style={{ color: rule.status === 'PASS' ? '#4ade80' : '#f87171', fontWeight: 700 }}>{rule.status}</td>
                                            <td style={{ color: '#cbd5e1' }}>{rule.message}</td>
                                        </tr>
                                        {isActive && (
                                            <tr className="expanded-details-row">
                                                <td colSpan="4">
                                                    <div className="expanded-details-box">
                                                        <div className="detail-row">
                                                            <strong>Description:</strong> <span>{rule.description || rule.message || 'No detailed description available.'}</span>
                                                        </div>
                                                        <div className="detail-row">
                                                            <strong>Failed Elements:</strong> <span>{ruleEntityIds.length} elements</span>
                                                        </div>
                                                        <div className="detail-row">
                                                            <strong>Recommendation:</strong> <span>Please review the affected elements in the 3D viewer. Check element properties and relationships.</span>
                                                        </div>
                                                    </div>
                                                </td>
                                            </tr>
                                        )}
                                    </React.Fragment>
                                );})}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Export Bar */}
            <div className="results-export-bar">
                <span className="results-export-label">Export:</span>
                <button className="export-btn export-html" onClick={() => setExportOpen(true)}>🗂 Open Export Dialog</button>
            </div>

            <ExportDialog
                isOpen={exportOpen}
                onClose={() => setExportOpen(false)}
                onExport={doExport}
            />
        </div>
    );
};

export default ValidationResultsPanel;
