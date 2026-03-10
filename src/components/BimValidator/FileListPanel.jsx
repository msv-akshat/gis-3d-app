import React, { useRef } from 'react';
import './styles/FileListPanel.css';

const STATUS_CONFIG = {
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
                <span className="file-list-title">🗂 IFC Files</span>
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
                    accept=".ifc"
                    multiple
                    style={{ display: 'none' }}
                    onChange={handleAddInput}
                />
            </div>
        </div>
    );
};

export default FileListPanel;
