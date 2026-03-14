import React, { Suspense, lazy } from 'react';
import WelcomeBanner from './WelcomeBanner';
import InfoCard from './InfoCard';
import BuildingDetails from './BuildingDetails';

const ValidationResultsPanel = lazy(() => import('./ValidationResultsPanel'));

const RightPanel = ({ file, files, showResults, onCloseResults, viewerSelection, isolateSelection, onSelectEntityIds, onSelectRuleEntities, onSelectClashEntities, onToggleIsolation, collapsed, onToggleCollapse }) => {
    const processedFiles = files.filter(e => e.status === 'done');

    if (collapsed) {
        return (
            <aside className="bv-right-panel--collapsed">
                <button className="bv-collapse-btn" onClick={onToggleCollapse} title="Expand">‹</button>
                {file?.status === 'done' && (
                    <button className="bv-collapse-btn" onClick={onToggleCollapse} title="View results" style={{ fontSize: 10 }}>✓</button>
                )}
            </aside>
        );
    }

    const totalClashes = processedFiles.reduce((s, e) => s + (e.clashReport?.summary?.total || 0), 0);
    const totalFailedRules = processedFiles.reduce((s, e) => s + (e.validationReport?.compliance?.failedRules || 0), 0);
    const approvedCount = processedFiles.filter(e => e.route?.routedTo === 'Approved').length;

    return (
        <aside className="bv-right-panel">
            <div className="bv-right-panel__header">
                <div className="bv-left-panel__title">Dashboard</div>
                <button className="bv-collapse-btn" onClick={onToggleCollapse} title="Collapse">›</button>
            </div>
            <div className="bv-right-panel__body">
                <WelcomeBanner activeFile={file} />
                <div className="bv-stats-row">
                    <InfoCard label="Files" value={processedFiles.length} detail="Processed" />
                    <InfoCard label="Approved" value={approvedCount} tone="success" detail="Routed" />
                    <InfoCard label="Failed" value={totalFailedRules} tone={totalFailedRules > 0 ? 'danger' : 'success'} detail="Rules" />
                    <InfoCard label="Clashes" value={totalClashes} tone={totalClashes > 0 ? 'warning' : 'success'} detail="Detected" />
                </div>
                <BuildingDetails
                    file={file}
                    viewerSelection={viewerSelection}
                    onSelectEntityIds={onSelectEntityIds}
                    onSelectRuleEntities={onSelectRuleEntities}
                />
                {showResults && file?.status === 'done' ? (
                    <section className="bv-results-shell">
                        <Suspense fallback={<div className="bv-empty">Loading results…</div>}>
                            <ValidationResultsPanel
                                file={file} onClose={onCloseResults}
                                viewerSelection={viewerSelection} isolateSelection={isolateSelection}
                                onSelectEntityIds={onSelectEntityIds} onSelectRuleEntities={onSelectRuleEntities}
                                onSelectClashEntities={onSelectClashEntities} onToggleIsolation={onToggleIsolation}
                            />
                        </Suspense>
                    </section>
                ) : (
                    <div className="bv-empty">Select a completed file to inspect validation results.</div>
                )}
            </div>
        </aside>
    );
};

export default RightPanel;