import React from 'react';

const BimValidationDashboard = ({ validationReport, setShowValidationPanel }) => {
    return (
        <div className="advanced-dashboard-overlay">
            {/* Card 1: Class Summary */}
            <div className="adv-panel">
                <div className="adv-panel-header">
                    <span style={{ color: '#63b3ed' }}>📊</span>
                    <h4>Class Summary</h4>
                    <button
                        className="validation-close-small"
                        onClick={() => setShowValidationPanel(false)}
                        title="Close Dashboard"
                    >
                        ✕
                    </button>
                </div>
                <table className="adv-class-table">
                    <thead>
                        <tr>
                            <th>Class</th>
                            <th className="text-right">Total</th>
                            <th className="text-right">Passed</th>
                            <th className="text-right">Failed</th>
                        </tr>
                    </thead>
                    <tbody>
                        {validationReport && Object.entries(validationReport.classSummary)
                            .sort((a, b) => b[1].total - a[1].total)
                            .map(([className, stats]) => (
                                <tr key={className}>
                                    <td>{className}</td>
                                    <td className="text-right">{stats.total}</td>
                                    <td className="text-right text-success">{stats.passed}</td>
                                    <td className="text-right text-danger">{stats.failed}</td>
                                </tr>
                            ))}
                    </tbody>
                </table>
            </div>

            {/* Card 2: Validation Stats */}
            <div className="adv-panel">
                <div className="adv-panel-header">
                    <span style={{ color: '#48bb78' }}>✅</span>
                    <h4>Validation Stats</h4>
                </div>
                <div className="adv-stats-grid">
                    <div className="adv-stat-box">
                        <div className="adv-stat-label">Total</div>
                        <div className="adv-stat-value total">{validationReport ? validationReport.total : 0}</div>
                    </div>
                    <div className="adv-stat-box">
                        <div className="adv-stat-label">Passed</div>
                        <div className="adv-stat-value passed">
                            {validationReport ? validationReport.passed : 0}
                            <div style={{ fontSize: '0.7rem', color: '#a0aec0' }}>
                                ({validationReport ? Math.round((validationReport.passed / validationReport.total) * 100) : 0}%)
                            </div>
                        </div>
                    </div>
                    <div className="adv-stat-box">
                        <div className="adv-stat-label">Failed</div>
                        <div className="adv-stat-value failed">
                            {validationReport ? validationReport.failed : 0}
                            <div style={{ fontSize: '0.7rem', color: '#a0aec0' }}>
                                ({validationReport ? Math.round((validationReport.failed / validationReport.total) * 100) : 0}%)
                            </div>
                        </div>
                    </div>
                    <div className="adv-stat-box">
                        <div className="adv-stat-label">Clashes</div>
                        <div className="adv-stat-value clashes">{validationReport ? validationReport.clashes : 0}</div>
                    </div>
                </div>
                <div className="adv-feature-row">
                    <span>Units consistent</span>
                    <span style={{ color: validationReport?.unitsConsistent ? '#48bb78' : '#f56565' }}>
                        {validationReport?.unitsConsistent ? '✅' : '❌'}
                    </span>
                </div>
                <div className="adv-feature-row">
                    <span>Has CRS</span>
                    <span style={{ color: validationReport?.hasCRS ? '#48bb78' : '#f56565' }}>
                        {validationReport?.hasCRS ? '✅' : '❌'}
                    </span>
                </div>
            </div>

            {/* Card 3: Clashes */}
            <div className="adv-panel">
                <div className="adv-panel-header">
                    <span style={{ color: '#ed8936' }}>⚡</span>
                    <h4>Clashes</h4>
                </div>
                <div className="adv-failed-list">
                    {validationReport && validationReport.clashDetails.length > 0 ? (
                        validationReport.clashDetails.map((clash, idx) => (
                            <div key={idx} className="adv-failed-item">
                                <div className="adv-failed-id">{clash.id}</div>
                                <div className="adv-failed-desc">{clash.desc}</div>
                            </div>
                        ))
                    ) : (
                        <div className="adv-clashes-empty" style={{ color: '#a0aec0' }}>No clashes found.</div>
                    )}
                </div>
            </div>

            {/* Card 4: Failed Elements */}
            <div className="adv-panel">
                <div className="adv-panel-header">
                    <span style={{ color: '#f56565' }}>❌</span>
                    <h4>Failed Elements</h4>
                </div>
                <div className="adv-failed-list">
                    {validationReport && validationReport.failedElements.length > 0 ? (
                        validationReport.failedElements.map((el, idx) => (
                            <div key={idx} className="adv-failed-item">
                                <div className="adv-failed-id">{el.id}</div>
                                <div className="adv-failed-desc">Missing required properties ({el.className})</div>
                            </div>
                        ))
                    ) : (
                        <div className="adv-clashes-empty">No failed elements detected.</div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default BimValidationDashboard;
