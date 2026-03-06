import React from 'react';

const FeatureInfoPanel = ({
    selectedFeatureInfo,
    setSelectedFeatureInfo,
    propertyKeys,
}) => {
    return (
        <div className="bim-property-panel">
            <div className="bim-property-header">
                <h4>Element Properties</h4>
                <button
                    className="bim-property-close"
                    onClick={() => setSelectedFeatureInfo(null)}
                >✕</button>
            </div>

            {selectedFeatureInfo ? (
                <>
                    <div className="bim-property-summary" style={{ padding: '10px', background: 'rgba(0,0,0,0.3)', borderRadius: '6px', marginBottom: '10px' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '10px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '10px' }}>
                            <div style={{ fontSize: '0.8rem', color: '#9fb7d1' }}><strong>Tower Lat:</strong> {selectedFeatureInfo.lat}</div>
                            <div style={{ fontSize: '0.8rem', color: '#9fb7d1' }}><strong>Tower Lon:</strong> {selectedFeatureInfo.lon}</div>
                            <div style={{ fontSize: '0.8rem', color: '#9fb7d1' }}><strong>Elev:</strong> {selectedFeatureInfo.height}m</div>

                            {selectedFeatureInfo.estimatedLength !== 'N/A' && (
                                <>
                                    <div style={{ fontSize: '0.8rem', color: '#ffb74d' }}><strong>Length:</strong> {selectedFeatureInfo.estimatedLength}m</div>
                                    <div style={{ fontSize: '0.8rem', color: '#ffb74d' }}><strong>Breadth:</strong> {selectedFeatureInfo.estimatedBreadth}m</div>
                                    <div style={{ fontSize: '0.8rem', color: '#ffb74d' }}><strong>Total Height:</strong> {selectedFeatureInfo.estimatedHeight}m</div>
                                </>
                            )}
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '4px' }}>
                            <div style={{ fontSize: '0.75rem', color: '#7e93a8' }}><strong>Select Lat/Lon:</strong> {selectedFeatureInfo.clickLat}, {selectedFeatureInfo.clickLon}</div>
                            <div style={{ fontSize: '0.75rem', color: '#7e93a8' }}><strong>Select Cartesian (X,Y,Z):</strong> {selectedFeatureInfo.cartesianX}, {selectedFeatureInfo.cartesianY}, {selectedFeatureInfo.cartesianZ}</div>
                        </div>
                    </div>
                    {selectedFeatureInfo.properties && Object.keys(selectedFeatureInfo.properties).length > 0 && (
                        <div className="bim-property-table-container">
                            <table className="bim-property-table">
                                <tbody>
                                    {propertyKeys.map((key) => {
                                        const val = selectedFeatureInfo.properties[key];
                                        const displayVal = typeof val === 'object' ? JSON.stringify(val) : String(val);
                                        return (
                                            <tr key={key}>
                                                <td className="bim-prop-key" title={key}>{key}</td>
                                                <td className="bim-prop-val" title={displayVal}>{displayVal}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                            {propertyKeys.length === 0 && (
                                <p style={{ textAlign: 'center', color: '#888', padding: '10px' }}>
                                    No standard properties available.
                                </p>
                            )}
                        </div>
                    )}
                </>
            ) : (
                <div style={{ padding: '20px', textAlign: 'center', color: '#888' }}>
                    Select an element to view properties
                </div>
            )}
        </div>
    );
};

export default FeatureInfoPanel;
