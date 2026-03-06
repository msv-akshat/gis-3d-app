import React from 'react';

const MapControls = ({
    BIM_ASSET_ID,
    TARGET_PLACEMENTS,
    tilesetInfo,
    lockCamera,
    photorealEnabled,
    showBounds,
    showIfcPanel,
    showValidationPanel,
    showClashPanel,
    zOffset,
    focusTileset,
    toggleCameraLock,
    togglePhotorealistic,
    toggleBounds,
    setShowIfcPanel,
    setShowValidationPanel,
    setShowClashPanel,
    setZOffset,
    setOptionsVisible,
    // Measurement Props
    measureMode,
    setMeasureMode,
    measurementDistance,
    measurementArea,
    resetMeasurement,
    flyToDesert,
}) => {
    return (
        <div className="map-controls">
            <h3>🏗️ BIM Tileset</h3>
            <p style={{ fontSize: '0.8rem', color: '#aaa', margin: '8px 0 12px' }}>
                Asset ID: {BIM_ASSET_ID}
            </p>
            <div style={{ fontSize: '0.75rem', color: '#9fb7d1', margin: '0 0 12px' }}>
                <strong>Placements:</strong>
                <ul style={{ paddingLeft: '20px', margin: '4px 0 0' }}>
                    {TARGET_PLACEMENTS.map((p, idx) => (
                        <li key={idx}>T{idx + 1}: {p.lat}, {p.lon}</li>
                    ))}
                </ul>
            </div>
            {tilesetInfo && (
                <p style={{ fontSize: '0.75rem', color: '#9fb7d1', margin: '0 0 12px' }}>
                    Bounds r={tilesetInfo.radius} | c=({tilesetInfo.center.x}, {tilesetInfo.center.y}, {tilesetInfo.center.z})
                </p>
            )}
            <button onClick={focusTileset}>Reset View</button>
            <button onClick={toggleCameraLock}>
                {lockCamera ? 'Unlock Camera' : 'Lock Camera'}
            </button>
            <button onClick={togglePhotorealistic}>
                {photorealEnabled ? 'Disable Photorealistic' : 'Enable Photorealistic'}
            </button>
            <button onClick={toggleBounds}>
                {showBounds ? 'Hide Bounds' : 'Show Bounds'}
            </button>
            <button onClick={() => setShowIfcPanel((v) => !v)}>
                {showIfcPanel ? 'Hide IFC Classes' : '📋 IFC Classes'}
            </button>
            <button onClick={() => setShowValidationPanel((v) => !v)}>
                {showValidationPanel ? 'Hide Dashboards' : '🚨 Dashboards'}
            </button>
            <button onClick={() => setShowClashPanel((v) => !v)}>
                {showClashPanel ? 'Hide Clash Detection' : '💥 Clash Detection'}
            </button>

            {/* Z-Offset Tuner */}
            <div style={{ marginTop: '15px', padding: '12px 10px', background: 'rgba(0,0,0,0.35)', borderRadius: '6px' }}>
                <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: '#9fb7d1', marginBottom: '8px' }}>
                    <span>Z-Offset (Tune Ground)</span>
                    <span>{zOffset}m</span>
                </label>
                <input
                    type="range"
                    min="-100"
                    max="100"
                    step="1"
                    value={zOffset}
                    onChange={(e) => setZOffset(parseFloat(e.target.value))}
                    style={{ width: '100%', cursor: 'ew-resize' }}
                />
            </div>

            {/* Measurement Tools */}
            <div style={{ marginTop: '15px', padding: '12px 10px', background: 'rgba(0,0,0,0.35)', borderRadius: '6px' }}>
                <h4 style={{ margin: '0 0 10px', fontSize: '0.85rem' }}>📐 Measurement Tools</h4>

                <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
                    <button
                        onClick={() => setMeasureMode(measureMode === 'distance' ? 'none' : 'distance')}
                        style={{ background: measureMode === 'distance' ? '#4caf50' : '#444', flex: 1 }}
                    >
                        Distance
                    </button>
                    <button
                        onClick={() => setMeasureMode(measureMode === 'area' ? 'none' : 'area')}
                        style={{ background: measureMode === 'area' ? '#4caf50' : '#444', flex: 1 }}
                    >
                        Area
                    </button>
                    <button onClick={resetMeasurement} style={{ padding: '6px 8px' }}>Reset</button>
                </div>

                <div style={{ fontSize: '0.8rem', color: '#9fb7d1', marginBottom: '4px' }}>
                    <strong>Distance:</strong> {measurementDistance.toFixed(2)} m
                </div>
                <div style={{ fontSize: '0.8rem', color: '#9fb7d1' }}>
                    <strong>Area:</strong> {measurementArea ? measurementArea.toFixed(2) : '0.00'} m²
                </div>

                {measureMode !== 'none' && (
                    <div style={{ fontSize: '0.7rem', color: '#aaa', marginTop: '6px' }}>
                        Click on the map/model to add points.
                    </div>
                )}

                {/* Calibration Tools */}
                <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                    <div style={{ fontSize: '0.75rem', color: '#9fb7d1', marginBottom: '4px' }}>Jump to Location:</div>
                    <button onClick={flyToDesert} style={{ fontSize: '0.75rem', padding: '4px 8px', background: '#3b82f6' }}>
                        Fly to Desert Site
                    </button>
                    <div style={{ fontSize: '0.65rem', color: '#aaa', margin: '6px 0 0 0', lineHeight: 1.4 }}>
                        * Rendering an array of BIM models.
                    </div>
                </div>
            </div>
        </div>
    );
};

export default MapControls;
