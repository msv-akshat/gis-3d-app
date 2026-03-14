import React, { useRef } from 'react';
import './styles/FileListPanel.css';

const STATUS_CONFIG = {
    uploading: { label: 'Uploading…', color: '#a78bfa', dot: '#a78bfa' },
    parsing: { label: 'Parsing…', color: '#f59e0b', dot: '#f59e0b' },
    validating: { label: 'Validating…', color: '#60a5fa', dot: '#60a5fa' },
    done: { label: 'Done', color: '#4ade80', dot: '#4ade80' },
    error: { label: 'Error', color: '#f87171', dot: '#f87171' },
};

const DISC_COLOR = {
    ARC: '#4a9eff',
    STR: '#4ade80',
    MEP: '#22d3ee',
    Unknown: '#888',
};

function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const FileListPanel = ({ files, activeFileId, onSelectFile, onRemoveFile, onRelocate, onAddMore, restoring }) => {
    const addInputRef = useRef(null);

    const handleAddInput = (e) => {
        const newFiles = Array.from(e.target.files);
        if (newFiles.length > 0) onAddMore(newFiles);
        e.target.value = '';
    };

    return (
        <div className="file-list-panel">
            <div className="file-list-header">
                <span className="file-list-title">🗂 BIM Files</span>
                <span className="file-list-count">{files.length}</span>
            </div>

            {restoring && files.length === 0 && (
                <div className="file-list-restoring">
                    <div className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />
                    <span>Restoring saved files…</span>
                </div>
            )}

            <div className="file-list-items">
                {files.map((file) => {
                    const cfg = STATUS_CONFIG[file.status] || STATUS_CONFIG.done;
                    const isActive = file.id === activeFileId;
                    const counts = file.disciplineCounts || {};

                    return (
                        <div
                            key={file.id}
                            className={`file-list-item ${isActive ? 'active' : ''}`}
                            onClick={() => onSelectFile(file.id)}
                        >
                            <div className="file-item-top">
                                <div className="file-item-name" title={file.name}>{file.name}</div>
                                <div className="file-item-actions">
                                    {file.status === 'done' && (
                                        <button
                                            className="file-item-edit"
                                            onClick={(e) => { e.stopPropagation(); onRelocate(file.id); }}
                                            title="Edit location"
                                        >📍</button>
                                    )}
                                    <button
                                        className="file-item-remove"
                                        onClick={(e) => { e.stopPropagation(); onRemoveFile(file.id); }}
                                        title="Remove file"
                                    >×</button>
                                </div>
                            </div>
                            <div className="file-item-meta">
                                <span className="file-item-size">{formatBytes(file.size)}</span>
                                <span className="file-item-status" style={{ color: cfg.color }}>
                                    <span className="status-dot" style={{ background: cfg.dot }} />
                                    {cfg.label}
                                </span>
                            </div>
                            {file.status !== 'done' && file.status !== 'error' && (
                                <div style={{ marginTop: 8 }}>
                                    <div style={{ height: 6, background: 'rgba(148,163,184,0.25)', borderRadius: 999, overflow: 'hidden' }}>
                                        <div
                                            style={{
                                                width: `${Math.max(file.progress || 0, 4)}%`,
                                                height: '100%',
                                                background: 'linear-gradient(90deg,#3b82f6,#22d3ee)',
                                            }}
                                        />
                                    </div>
                                    <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 3 }}>{file.progress || 0}%</div>
                                </div>
                            )}
                            {file.status === 'done' && (
                                <div className="file-item-disciplines">
                                    {Object.entries(counts).map(([disc, count]) => (
                                        <span
                                            key={disc}
                                            className="disc-badge"
                                            style={{ color: DISC_COLOR[disc] || '#888', borderColor: DISC_COLOR[disc] || '#888' }}
                                        >
                                            {disc}: {count}
                                        </span>
                                    ))}
                                </div>
                            )}
                            {file.status === 'done' && (
                                <div className="file-item-badges">
                                    {file.validationReport?.compliance?.acceptanceCriteriaMet ? (
                                        <span className="vbadge vbadge--pass">PASS</span>
                                    ) : (
                                        <span className="vbadge vbadge--fail">FAIL</span>
                                    )}
                                    {(file.validationReport?.compliance?.failedRules || 0) > 0 && (
                                        <span className="vbadge vbadge--rules">
                                            {file.validationReport.compliance.failedRules} rules
                                        </span>
                                    )}
                                    {(file.clashReport?.summary?.total || 0) > 0 && (
                                        <span className="vbadge vbadge--clash">
                                            {file.clashReport.summary.total} clashes
                                        </span>
                                    )}
                                </div>
                            )}
                            {file.status === 'done' && file.route && (
                                <div
                                    style={{
                                        marginTop: 8,
                                        display: 'inline-flex',
                                        fontSize: 11,
                                        borderRadius: 999,
                                        padding: '2px 8px',
                                        border: `1px solid ${file.route.routedTo === 'Approved' ? '#22c55e66' : '#ef444466'}`,
                                        color: file.route.routedTo === 'Approved' ? '#4ade80' : '#f87171',
                                        background: file.route.routedTo === 'Approved' ? '#22c55e1a' : '#ef44441a',
                                    }}
                                >
                                    Route: {file.route.routedTo}
                                </div>
                            )}
                            {file.status === 'done' && file.anchor && (
                                <div className="file-item-coords">
                                    📍 {file.anchor.lat.toFixed(4)}°, {file.anchor.lon.toFixed(4)}°
                                    {file.anchor.alt ? ` · ${file.anchor.alt.toFixed(0)}m` : ''}
                                </div>
                            )}
                            {file.status === 'error' && (
                                <div className="file-item-error">{file.errorMsg}</div>
                            )}
                        </div>
                    );
                })}
            </div>

            <div className="file-list-footer">
                <button className="file-list-add-btn" onClick={() => addInputRef.current?.click()}>
                    + Add More Files
                </button>
                <input
                    ref={addInputRef}
                    type="file"
                    accept=".ifc,.rvt"
                    multiple
                    style={{ display: 'none' }}
                    onChange={handleAddInput}
                />
            </div>
        </div>
    );
};

export default FileListPanel;
