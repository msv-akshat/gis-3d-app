import React from 'react';

const IfcClassesPanel = ({
    ifcClassesLoading,
    ifcClassData,
    highlightedClass,
    highlightClass,
    setShowIfcPanel,
    extractIfcClasses,
}) => {
    return (
        <div className="ifc-classes-panel">
            <div className="ifc-classes-header">
                <span className="ifc-classes-icon">📋</span>
                <h4>IFC Classes</h4>
                <button
                    className="ifc-classes-close"
                    onClick={() => setShowIfcPanel(false)}
                >✕</button>
            </div>
            {ifcClassesLoading && (
                <div className="ifc-classes-loading">
                    <div className="spinner" style={{ width: 24, height: 24, borderWidth: 2 }}></div>
                    <span>Scanning tiles…</span>
                </div>
            )}
            {!ifcClassesLoading && ifcClassData && Object.keys(ifcClassData).length > 0 && (
                <>
                    <table className="ifc-classes-table">
                        <thead>
                            <tr>
                                <th className="ifc-th-class">IFC Class</th>
                                <th className="ifc-th-count">Elements</th>
                            </tr>
                        </thead>
                        <tbody>
                            {Object.entries(ifcClassData)
                                .sort((a, b) => b[1].total - a[1].total)
                                .map(([className, count]) => (
                                    <tr
                                        key={className}
                                        className={`ifc-class-row ${highlightedClass === className ? 'selected' : ''}`}
                                        onClick={() => highlightClass(className)}
                                        style={{ cursor: 'pointer' }}
                                    >
                                        <td className="ifc-class-name">
                                            {className}
                                            {highlightedClass === className && <span style={{ marginLeft: 8 }}>👁️</span>}
                                        </td>
                                        <td className="ifc-class-count">{count.total}</td>
                                    </tr>
                                ))}
                        </tbody>
                    </table>
                    <div className="ifc-classes-total">
                        <span>Total</span>
                        <span className="ifc-total-count">
                            {Object.values(ifcClassData).reduce((sum, c) => sum + c.total, 0)}
                        </span>
                    </div>
                </>
            )}
            {!ifcClassesLoading && (!ifcClassData || Object.keys(ifcClassData).length === 0) && (
                <div className="ifc-classes-empty">
                    No IFC class data found. Tiles may still be loading — try again shortly.
                    <button onClick={extractIfcClasses} style={{ marginTop: 8 }}>🔄 Rescan</button>
                </div>
            )}
        </div>
    );
};

export default IfcClassesPanel;
