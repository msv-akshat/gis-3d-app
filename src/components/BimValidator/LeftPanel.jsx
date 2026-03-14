import React, { useRef } from 'react';
import UploadPanel from './UploadPanel';
import FileListPanel from './FileListPanel';

const LeftPanel = ({ files, activeFileId, restoring, onFilesAdded, onSelectFile, onRemoveFile, onRelocate, onOpenRules, collapsed, onToggleCollapse }) => {
    const quickUploadRef = useRef(null);

    if (collapsed) {
        return (
            <aside className="bv-left-panel--collapsed">
                <button className="bv-collapse-btn" onClick={onToggleCollapse} title="Expand file panel">›</button>
                <button className="bv-collapse-btn" onClick={() => quickUploadRef.current?.click()} title="Upload BIM file">+</button>
                <input
                    ref={quickUploadRef} type="file" accept=".ifc,.rvt" multiple style={{ display: 'none' }}
                    onChange={(e) => { const p = Array.from(e.target.files); if (p.length) onFilesAdded(p); e.target.value = ''; }}
                />
            </aside>
        );
    }

    return (
        <aside className="bv-left-panel">
            <div className="bv-left-panel__header">
                <div className="bv-left-panel__title">BIM Files</div>
                <div style={{ display: 'flex', gap: 4 }}>
                    <button className="bv-collapse-btn" onClick={onOpenRules} title="Rules">⚙</button>
                    <button className="bv-collapse-btn" onClick={onToggleCollapse} title="Collapse panel">‹</button>
                </div>
            </div>
            <div className="bv-left-panel__body">
                {files.length === 0 && !restoring ? (
                    <UploadPanel onFilesAdded={onFilesAdded} />
                ) : (
                    <FileListPanel
                        files={files} activeFileId={activeFileId}
                        onSelectFile={onSelectFile} onRemoveFile={onRemoveFile}
                        onRelocate={onRelocate} onAddMore={onFilesAdded} restoring={restoring}
                    />
                )}
            </div>
        </aside>
    );
};

export default LeftPanel;