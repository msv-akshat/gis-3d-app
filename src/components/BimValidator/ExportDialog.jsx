import React from 'react';
import './styles/ExportDialog.css';

const ExportDialog = ({ isOpen, onClose, onExport }) => {
    if (!isOpen) return null;

    const actions = [
        { id: 'json', label: 'JSON', icon: '📄', description: 'Machine-readable report output' },
        { id: 'html', label: 'HTML', icon: '🌐', description: 'Human-readable report page' },
        { id: 'excel', label: 'Excel', icon: '📊', description: 'Spreadsheet for compliance tracking' },
    ];

    return (
        <div className="export-dialog-backdrop" onClick={onClose}>
            <div className="export-dialog" onClick={(e) => e.stopPropagation()}>
                <div className="export-dialog-header">
                    <h3>Export Report</h3>
                    <button onClick={onClose} className="export-dialog-close">✕</button>
                </div>

                <p className="export-dialog-sub">Choose an output format for the validation report.</p>

                <div className="export-dialog-actions">
                    {actions.map((action) => (
                        <button
                            key={action.id}
                            className="export-action"
                            onClick={() => {
                                onExport(action.id);
                                onClose();
                            }}
                        >
                            <span className="export-action-icon">{action.icon}</span>
                            <span className="export-action-label">{action.label}</span>
                            <span className="export-action-desc">{action.description}</span>
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default ExportDialog;
