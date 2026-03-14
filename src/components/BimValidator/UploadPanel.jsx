import React, { useCallback } from 'react';
import './styles/UploadPanel.css';

const UploadPanel = ({ onFilesAdded }) => {
    const handleDrop = useCallback((e) => {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.classList.remove('drag-over');
        const files = Array.from(e.dataTransfer.files).filter((f) => /\.(ifc|rvt)$/i.test(f.name));
        if (files.length > 0) onFilesAdded(files);
    }, [onFilesAdded]);

    const handleDragOver = (e) => {
        e.preventDefault();
        e.currentTarget.classList.add('drag-over');
    };

    const handleDragLeave = (e) => {
        e.currentTarget.classList.remove('drag-over');
    };

    const handleFileInput = (e) => {
        const files = Array.from(e.target.files);
        if (files.length > 0) onFilesAdded(files);
        e.target.value = '';
    };

    return (
        <div className="upload-panel">
            <div className="upload-brand">
                <div className="upload-brand-icon">🏗️</div>
                <h1 className="upload-brand-title">BIM Validator</h1>
                <p className="upload-brand-sub">Upload IFC or Revit files to validate and inspect BIM models in 3D</p>
            </div>

            <label
                className="upload-drop-zone"
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                htmlFor="ifc-file-input"
            >
                <div className="upload-drop-icon">📂</div>
                <div className="upload-drop-title">Drop BIM files here</div>
                <div className="upload-drop-sub">or click to browse your computer</div>
                <div className="upload-drop-hint">Supports .ifc and .rvt files · Multiple files allowed</div>
                <input
                    id="ifc-file-input"
                    type="file"
                    accept=".ifc,.rvt"
                    multiple
                    style={{ display: 'none' }}
                    onChange={handleFileInput}
                />
            </label>

            <div className="upload-features">
                <div className="upload-feature">
                    <span className="upload-feature-icon">🌍</span>
                    <span>Auto geo-placement from IfcSite</span>
                </div>
                <div className="upload-feature">
                    <span className="upload-feature-icon">⚡</span>
                    <span>Cross-discipline clash detection</span>
                </div>
                <div className="upload-feature">
                    <span className="upload-feature-icon">📊</span>
                    <span>Export to Excel, HTML or JSON</span>
                </div>
            </div>
        </div>
    );
};

export default UploadPanel;
