import React, { useState, useEffect } from 'react';
import './styles/PlacementModal.css';

const MODES = ['auto', 'latlon', 'xyz'];
const MODE_LABELS = {
    auto: '🌐 Auto (IfcSite)',
    latlon: '📍 Lat / Lon',
    xyz: '📐 X / Y / Z Offset',
};

const DEFAULT_BASE = { lon: 71.9269, lat: 27.0238 };

/**
 * PlacementModal
 *
 * Props:
 *   files            – [{ name, size }] array
 *   detectedCoords   – [null | { lat, lon, elevation }] per file
 *   initialAnchor    – { lon, lat, alt } pre-fill (relocate mode)
 *   isRelocate       – bool: true = editing after load
 *   onConfirm(placement) – placement = { mode, lat?, lon?, alt?, xOff?, yOff?, zOff? }
 *   onCancel()
 *   onRequestMapPick(callback) – parent activates map-click mode then calls callback({ lat, lon })
 */
const PlacementModal = ({
    files = [],
    detectedCoords = [],
    initialAnchor = null,
    isRelocate = false,
    onConfirm,
    onCancel,
    onRequestMapPick,
}) => {
    const firstDetected = detectedCoords?.[0];
    const hasDetected = firstDetected && (firstDetected.lat !== 0 || firstDetected.lon !== 0);

    // Pre-fill lat/lon from initialAnchor (relocate) or IfcSite (detected)
    const prefill = initialAnchor
        ? { lat: initialAnchor.lat.toFixed(6), lon: initialAnchor.lon.toFixed(6), alt: initialAnchor.alt?.toFixed(1) ?? '' }
        : hasDetected
            ? { lat: firstDetected.lat.toFixed(6), lon: firstDetected.lon.toFixed(6), alt: firstDetected.elevation?.toFixed(1) ?? '' }
            : { lat: '', lon: '', alt: '' };

    const prefillTransform = initialAnchor ? {
        heading: initialAnchor.heading ?? 0,
        pitch: initialAnchor.pitch ?? 0,
        roll: initialAnchor.roll ?? 0,
        scale: initialAnchor.scale ?? 1.0,
    } : { heading: 0, pitch: 0, roll: 0, scale: 1.0 };

    const [mode, setMode] = useState(isRelocate ? 'latlon' : (hasDetected ? 'auto' : 'latlon'));
    const [latlon, setLatlon] = useState(prefill);
    const [xyz, setXyz] = useState({ x: '', y: '', z: '' });
    const [transform, setTransform] = useState(prefillTransform);
    const [picking, setPicking] = useState(false); // map-pick mode active

    const handlePickFromMap = () => {
        setPicking(true);
        onRequestMapPick(({ lat, lon }) => {
            setLatlon(prev => ({ ...prev, lat: lat.toFixed(6), lon: lon.toFixed(6) }));
            setPicking(false);
        });
    };

    const fillFromDetected = () => {
        if (!firstDetected) return;
        setLatlon({
            lat: firstDetected.lat.toFixed(6),
            lon: firstDetected.lon.toFixed(6),
            alt: firstDetected.elevation?.toFixed(1) ?? '',
        });
        setMode('latlon');
    };

    const handleConfirm = () => {
        let result = {};

        if (mode === 'auto') {
            result = { mode: 'auto' };
        } else if (mode === 'latlon') {
            const lat = parseFloat(latlon.lat);
            const lon = parseFloat(latlon.lon);
            const alt = latlon.alt !== '' ? parseFloat(latlon.alt) : null;
            if (isNaN(lat) || isNaN(lon)) return alert('Please enter valid Latitude and Longitude.');
            if (lat < -90 || lat > 90) return alert('Latitude must be between -90 and 90.');
            if (lon < -180 || lon > 180) return alert('Longitude must be between -180 and 180.');
            result = { mode: 'latlon', lat, lon, alt };
        } else if (mode === 'xyz') {
            const xOff = xyz.x !== '' ? parseFloat(xyz.x) : 0;
            const yOff = xyz.y !== '' ? parseFloat(xyz.y) : 0;
            const zOff = xyz.z !== '' ? parseFloat(xyz.z) : 0;
            if (isNaN(xOff) || isNaN(yOff) || isNaN(zOff)) return alert('Please enter valid X/Y/Z values.');
            result = { mode: 'xyz', xOff, yOff, zOff };
        }

        result.heading = parseFloat(transform.heading) || 0;
        result.pitch = parseFloat(transform.pitch) || 0;
        result.roll = parseFloat(transform.roll) || 0;
        result.scale = parseFloat(transform.scale) || 1.0;

        return onConfirm(result);
    };

    // While pick mode is active, show a minimal "waiting" overlay instead of the full modal
    if (picking) {
        return (
            <div className="placement-modal-backdrop pick-mode-backdrop">
                <div className="pm-pick-hint" onClick={e => e.stopPropagation()}>
                    <span className="pm-pick-hint-icon">📍</span>
                    <span>Click anywhere on the map to set location</span>
                    <button className="pm-pick-cancel" onClick={() => setPicking(false)}>Cancel</button>
                </div>
            </div>
        );
    }

    const fileLabel = files.length === 1
        ? files[0].name
        : `${files.length} files`;

    return (
        <div className="placement-modal-backdrop">
            <div className="placement-modal">
                {/* ── Header ───────────────────────────────────────────────── */}
                <div className="pm-header">
                    <div className="pm-header-left">
                        <span className="pm-icon">{isRelocate ? '🔀' : '📐'}</span>
                        <div>
                            <div className="pm-title">{isRelocate ? 'Edit Model Location' : 'Set Model Placement'}</div>
                            <div className="pm-subtitle">{fileLabel}</div>
                        </div>
                    </div>
                    <button className="pm-cancel-x" onClick={onCancel}>✕</button>
                </div>

                {/* ── Mode tabs (not shown in relocate mode for simplicity) ─ */}
                {!isRelocate && (
                    <div className="pm-tabs">
                        {MODES.map(m => (
                            <button
                                key={m}
                                className={`pm-tab ${mode === m ? 'active' : ''}`}
                                onClick={() => setMode(m)}
                            >
                                {MODE_LABELS[m]}
                            </button>
                        ))}
                    </div>
                )}

                {/* ── Content ───────────────────────────────────────────────── */}
                <div className="pm-content">
                    {/* Auto ─────────────────────────────────────────────────── */}
                    {mode === 'auto' && !isRelocate && (
                        <div className="pm-auto-info">
                            {hasDetected ? (
                                <>
                                    <div className="pm-detected-badge">✅ IfcSite coordinates found in file</div>
                                    <div className="pm-coord-grid">
                                        <div className="pm-coord-item">
                                            <span className="pm-coord-lbl">Latitude</span>
                                            <span className="pm-coord-val">{firstDetected.lat.toFixed(6)}°</span>
                                        </div>
                                        <div className="pm-coord-item">
                                            <span className="pm-coord-lbl">Longitude</span>
                                            <span className="pm-coord-val">{firstDetected.lon.toFixed(6)}°</span>
                                        </div>
                                        <div className="pm-coord-item">
                                            <span className="pm-coord-lbl">Elevation</span>
                                            <span className="pm-coord-val">{firstDetected.elevation?.toFixed(1) ?? '—'} m</span>
                                        </div>
                                    </div>
                                    <button className="pm-link-btn" onClick={fillFromDetected}>
                                        ✏️ Edit these coordinates instead
                                    </button>
                                </>
                            ) : (
                                <>
                                    <div className="pm-no-coords-badge">⚠️ No IfcSite geo-coords in this file</div>
                                    <p className="pm-hint">
                                        The model will be placed at the default anchor{' '}
                                        <strong>({DEFAULT_BASE.lat}°N, {DEFAULT_BASE.lon}°E)</strong>.
                                        Switch to <em>Lat / Lon</em> or click map to set a custom location.
                                    </p>
                                    <button className="pm-pick-map-btn" onClick={() => { setMode('latlon'); handlePickFromMap(); }}>
                                        🗺️ Click on Map to Choose Location
                                    </button>
                                </>
                            )}
                        </div>
                    )}

                    {/* Lat / Lon ────────────────────────────────────────────── */}
                    {(mode === 'latlon' || isRelocate) && (
                        <div className="pm-form">
                            {/* Map pick button */}
                            <button className="pm-pick-map-btn" onClick={handlePickFromMap}>
                                🗺️ Click on Map to Pick Location
                                <span className="pm-pick-hint-sub">Click after the dialog minimizes</span>
                            </button>

                            <div className="pm-or-divider"><span>or enter manually</span></div>

                            <div className="pm-field-row">
                                <div className="pm-field">
                                    <label className="pm-label">Latitude °</label>
                                    <input
                                        className="pm-input"
                                        type="number"
                                        step="any"
                                        placeholder="e.g. 28.6139"
                                        value={latlon.lat}
                                        onChange={e => setLatlon(p => ({ ...p, lat: e.target.value }))}
                                    />
                                </div>
                                <div className="pm-field">
                                    <label className="pm-label">Longitude °</label>
                                    <input
                                        className="pm-input"
                                        type="number"
                                        step="any"
                                        placeholder="e.g. 77.2090"
                                        value={latlon.lon}
                                        onChange={e => setLatlon(p => ({ ...p, lon: e.target.value }))}
                                    />
                                </div>
                            </div>

                            <div className="pm-field">
                                <label className="pm-label">
                                    Altitude (m)
                                    <span className="pm-optional"> — leave blank to auto-sample terrain</span>
                                </label>
                                <input
                                    className="pm-input"
                                    type="number"
                                    step="any"
                                    placeholder="Leave blank to auto-sample"
                                    value={latlon.alt}
                                    onChange={e => setLatlon(p => ({ ...p, alt: e.target.value }))}
                                />
                            </div>

                            {hasDetected && !isRelocate && (
                                <button className="pm-link-btn" onClick={fillFromDetected}>
                                    📋 Use IfcSite coords ({firstDetected.lat.toFixed(4)}°, {firstDetected.lon.toFixed(4)}°)
                                </button>
                            )}
                        </div>
                    )}

                    {/* X / Y / Z ───────────────────────────────────────────── */}
                    {mode === 'xyz' && !isRelocate && (
                        <div className="pm-form">
                            <p className="pm-hint xyz-hint">
                                X/Y are offsets in <strong>metres</strong> east/north from the default anchor
                                ({DEFAULT_BASE.lat}°N, {DEFAULT_BASE.lon}°E). Z is height above terrain in metres.
                            </p>
                            <div className="pm-field-row three-col">
                                {[['x', 'X (East m)'], ['y', 'Y (North m)'], ['z', 'Z (Up m)']].map(([k, lbl]) => (
                                    <div className="pm-field" key={k}>
                                        <label className="pm-label">{lbl}</label>
                                        <input
                                            className="pm-input"
                                            type="number"
                                            step="any"
                                            placeholder="0"
                                            value={xyz[k]}
                                            onChange={e => setXyz(p => ({ ...p, [k]: e.target.value }))}
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* ── Transform (Rotation & Scale) ──────────────────────── */}
                    <div className="pm-form pm-transform-section" style={{ marginTop: '20px' }}>
                        <div className="pm-or-divider"><span>orientation & scale</span></div>
                        <div className="pm-field-row" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
                            {[['heading', 'Heading°'], ['pitch', 'Pitch°'], ['roll', 'Roll°'], ['scale', 'Scale']].map(([k, lbl]) => (
                                <div className="pm-field" key={k}>
                                    <label className="pm-label">{lbl}</label>
                                    <input
                                        className="pm-input"
                                        type="number"
                                        step={k === 'scale' ? '0.1' : 'any'}
                                        min={k === 'scale' ? '0.001' : undefined}
                                        value={transform[k]}
                                        onChange={e => setTransform(p => ({ ...p, [k]: e.target.value }))}
                                    />
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* ── Footer ───────────────────────────────────────────────── */}
                <div className="pm-footer">
                    <button className="pm-btn-cancel" onClick={onCancel}>Cancel</button>
                    <button className="pm-btn-confirm" onClick={handleConfirm}>
                        {isRelocate ? '🔀 Relocate Model' : '✓ Load Model'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default PlacementModal;
