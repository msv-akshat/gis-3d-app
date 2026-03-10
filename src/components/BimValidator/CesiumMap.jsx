import React, { useEffect, useRef } from 'react';
import * as Cesium from 'cesium';
import { DEFAULT_ANCHOR } from '../../utils/validationHelpers';

const CESIUM_TOKEN = import.meta.env.VITE_CESIUM_ION_TOKEN;
if (CESIUM_TOKEN) Cesium.Ion.defaultAccessToken = CESIUM_TOKEN;

const CesiumMap = ({
    viewerRef,
    files,
    activeFileId,
    cesiumReady,
    setCesiumReady,
    cameraMode,
    setCameraMode,
    anyParsing,
    restoring,
    children // For rendering the file tabs on top of the map
}) => {
    const cesiumContainer = useRef(null);
    const photorealRef = useRef(null);
    const orbitEntityRef = useRef(null);

    // ── init Cesium ──────────────────────────────────────────────────────────
    useEffect(() => {
        if (cesiumContainer.current && !viewerRef.current) {
            initCesium();
        }
        return () => {
            if (viewerRef.current && !viewerRef.current.isDestroyed()) {
                viewerRef.current.destroy();
                viewerRef.current = null;
            }
        };
    }, [viewerRef]); // Added viewerRef as dependency, though it is stable

    const initCesium = async () => {
        if (cesiumContainer.current) cesiumContainer.current.innerHTML = '';

        const viewer = new Cesium.Viewer(cesiumContainer.current, {
            imageryProvider: new Cesium.OpenStreetMapImageryProvider({ url: 'https://tile.openstreetmap.org/' }),
            baseLayerPicker: false,
            geocoder: false,
            homeButton: false,
            sceneModePicker: false,
            navigationHelpButton: false,
            animation: false,
            timeline: false,
            fullscreenButton: false,
            vrButton: false,
            infoBox: false,
            selectionIndicator: false,
        });
        viewer.cesiumWidget.creditContainer.style.display = 'none';
        viewer.scene.globe.depthTestAgainstTerrain = false;
        viewerRef.current = viewer;

        if (CESIUM_TOKEN) {
            try {
                photorealRef.current = await Cesium.createGooglePhotorealistic3DTileset();
                viewer.scene.primitives.add(photorealRef.current);
                viewer.scene.globe.show = false;
            } catch (_) { }
        }

        // Default overview
        viewer.camera.setView({
            destination: Cesium.Cartesian3.fromDegrees(DEFAULT_ANCHOR.lon, DEFAULT_ANCHOR.lat, 8000),
            orientation: { heading: 0, pitch: Cesium.Math.toRadians(-60), roll: 0 },
        });

        viewer.scene.screenSpaceCameraController.enableInputs = true;
        setCesiumReady(true);
    };

    // ── Handle Camera Modes (Orbit active file) ─────────────────────────────
    useEffect(() => {
        const viewer = viewerRef.current;
        if (!viewer) return;

        // Ensure inputs are always enabled for orbiting/moving
        viewer.scene.screenSpaceCameraController.enableInputs = true;

        if (cameraMode === 'orbit' && activeFileId) {
            const file = files.find(f => f.id === activeFileId);
            if (file && file.boundingSphere) {
                if (!orbitEntityRef.current) {
                    orbitEntityRef.current = viewer.entities.add({
                        position: file.boundingSphere.center,
                        point: { pixelSize: 0, show: false }
                    });
                } else {
                    orbitEntityRef.current.position = file.boundingSphere.center;
                }
                viewer.trackedEntity = orbitEntityRef.current;
            }
        } else {
            viewer.trackedEntity = undefined;
        }
    }, [cameraMode, activeFileId, files, viewerRef]);


    return (
        <div className="bim-map-area">
            <div ref={cesiumContainer} className="bim-cesium-container" />

            {cesiumReady && files.length === 0 && !restoring && (
                <div className="bim-map-notice"><span>Upload an IFC file to see it here</span></div>
            )}

            {(anyParsing || restoring) && (
                <div className="bim-parse-overlay">
                    <div className="spinner" />
                    <span>{restoring ? 'Restoring saved files…' : 'Processing IFC…'}</span>
                </div>
            )}

            {children}

            {/* ── Camera Mode Toggle ─────────────────────────────────────── */}
            <button
                className={`bim-camera-mode-btn ${cameraMode === 'orbit' ? 'orbit-active' : ''}`}
                onClick={() => setCameraMode(prev => prev === 'free' ? 'orbit' : 'free')}
                title={cameraMode === 'orbit' ? "Switch to Free Camera" : "Orbit around active model"}
            >
                {cameraMode === 'orbit' ? '🔄 Orbit Mode' : '🌐 Free Cam'}
            </button>
        </div>
    );
};

export default CesiumMap;
