import React from 'react';
import { createBuilding3DModel } from './Building3D';
import { buildRuleEntityMap } from '../../hooks/useBimFiles';

function formatBytes(bytes = 0) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const BuildingDetails = ({ file, viewerSelection, onSelectEntityIds, onSelectRuleEntities }) => {
    if (!file) {
        return (
            <section className="bv-card">
                <div className="bv-card__header"><span className="bv-card__title">Building Details</span></div>
                <div className="bv-card__body"><div className="bv-empty">Select a processed BIM file to inspect metadata.</div></div>
            </section>
        );
    }

    const model = createBuilding3DModel(file);
    const disciplineCounts = model.disciplineCounts || {};
    const compliance = model.compliance;
    const failedRules = (file.validationReport?.ruleResults || []).filter(r => r.status === 'FAIL').slice(0, 6);
    const ruleEntityMap = buildRuleEntityMap(file);
    const selectionIds = new Set(viewerSelection?.entityIds || []);

    return (
        <section className="bv-card">
            <div className="bv-card__header"><span className="bv-card__title">Building Details</span></div>
            <div className="bv-card__body">
                <div className="bv-detail-grid">
                    <div><div className="bv-detail-item__label">File</div><div className="bv-detail-item__value">{model.name}</div></div>
                    <div><div className="bv-detail-item__label">Size</div><div className="bv-detail-item__value">{formatBytes(model.size)}</div></div>
                    <div><div className="bv-detail-item__label">Format</div><div className="bv-detail-item__value">{model.fileFormat}</div></div>
                    <div><div className="bv-detail-item__label">Version</div><div className="bv-detail-item__value">{model.fileFormat === 'REVIT' ? (model.revitVersion || 'Unknown') : (model.ifcVersion || 'Unknown')}</div></div>
                    <div><div className="bv-detail-item__label">Route</div><div className="bv-detail-item__value">{model.route}</div></div>
                    <div><div className="bv-detail-item__label">Rules</div><div className="bv-detail-item__value">{compliance?.passedRules || 0} pass / {compliance?.failedRules || 0} fail</div></div>
                    <div><div className="bv-detail-item__label">Anchor</div><div className="bv-detail-item__value">{model.anchor ? `${model.anchor.lat.toFixed(5)}, ${model.anchor.lon.toFixed(5)}` : 'Not set'}</div></div>
                </div>

                {Object.keys(disciplineCounts).length > 0 && (
                    <div style={{ marginTop: 10 }}>
                        <div className="bv-detail-item__label" style={{ marginBottom: 4 }}>Disciplines</div>
                        <div className="bv-tag-list">
                            {Object.entries(disciplineCounts).map(([d, c]) => (
                                <span key={d} className="bv-tag">{d}: {c}</span>
                            ))}
                        </div>
                    </div>
                )}

                {((file.validationReport?.failedElements || []).length > 0 || failedRules.length > 0) && (
                    <div style={{ marginTop: 10 }}>
                        <div className="bv-detail-item__label" style={{ marginBottom: 4 }}>Issue Selection</div>
                        <div className="bv-tag-list">
                            {(file.validationReport?.failedElements || []).slice(0, 8).map(el => (
                                <button key={el.id} type="button"
                                    className={`bv-tag bv-tag--interactive${selectionIds.has(el.id) ? ' bv-tag--active' : ''}`}
                                    onClick={() => onSelectEntityIds?.([el.id], 'FAIL', `${el.className} issue`)}
                                >{el.className}: {el.id}</button>
                            ))}
                            {failedRules.map(rule => {
                                const ids = ruleEntityMap[rule.ruleId] || [];
                                if (!ids.length) return null;
                                return (
                                    <button key={rule.ruleId} type="button"
                                        className={`bv-tag bv-tag--interactive${ids.some(id => selectionIds.has(id)) ? ' bv-tag--active' : ''}`}
                                        onClick={() => onSelectRuleEntities?.(rule)}
                                    >{rule.title}</button>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        </section>
    );
};

export default BuildingDetails;