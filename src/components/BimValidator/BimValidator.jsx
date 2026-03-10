import React, { useRef, useState, useCallback } from 'react';
import * as Cesium from 'cesium';
import UploadPanel from './UploadPanel';
import FileListPanel from './FileListPanel';
import PlacementModal from './PlacementModal';
import ValidationResultsPanel from './ValidationResultsPanel';
import CesiumMap from './CesiumMap';
import { useBimFiles } from '../../hooks/useBimFiles';
import './styles/BimValidator.css';

const BimValidator = () => {
    const viewerRef = useRef(null);
    const [cesiumReady, setCesiumReady] = useState(false);
    const [cameraMode, setCameraMode] = useState('free');
    const [showResults, setShowResults] = useState(false);
    const mapPickCallbackRef = useRef(null);

    const {
        files,
        activeFileId,
        restoring,
        placementModal,
        relocateModal,
        handleFilesAdded,
        handlePlacementConfirm,
        handlePlacementCancel,
        handleRelocateFile,
        handleRelocateConfirm,
        handleRelocateCancel,
        handleSelectFile,
        handleRemoveFile
    } = useBimFiles(viewerRef, cesiumReady);

    // ── Map-pick: modal requests user to click on globe ──────────────────────
    const handleMapPickRequest = useCallback((callback) => {
        mapPickCallbackRef.current = callback;
        const viewer = viewerRef.current;
        if (!viewer) return;

        const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
        handler.setInputAction((click) => {
            let cartesian;
            try {
                if (viewer.scene.pickPositionSupported) {
                    cartesian = viewer.scene.pickPosition(click.position);
                }
            } catch (e) { }

            if (!cartesian) {
                const ray = viewer.camera.getPickRay(click.position);
                cartesian = viewer.scene.globe.pick(ray, viewer.scene);
            }

            if (!cartesian) {
                cartesian = viewer.camera.pickEllipsoid(click.position, viewer.scene.globe.ellipsoid);
            }

            if (cartesian) {
                const carto = Cesium.Cartographic.fromCartesian(cartesian);
                const lat = Cesium.Math.toDegrees(carto.latitude);
                const lon = Cesium.Math.toDegrees(carto.longitude);
                handler.destroy();
                if (mapPickCallbackRef.current) {
                    mapPickCallbackRef.current({ lat, lon });
                    mapPickCallbackRef.current = null;
                }
            }
        }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
    }, []);

    const activeFile = files.find(f => f.id === activeFileId) || null;
    const anyParsing = files.some(f => f.status === 'parsing');

    return (
        <div className="bim-validator">
            <div className="bim-left-panel">
                {files.length === 0 && !restoring ? (
                    <UploadPanel onFilesAdded={handleFilesAdded} />
                ) : (
                    <FileListPanel
                        files={files}
                        activeFileId={activeFileId}
                        onSelectFile={(id) => {
                            handleSelectFile(id);
                            setShowResults(true);
                        }}
                        onRemoveFile={handleRemoveFile}
                        onRelocate={handleRelocateFile}
                        onAddMore={handleFilesAdded}
                        restoring={restoring}
                    />
                )}
            </div>

            <CesiumMap
                viewerRef={viewerRef}
                files={files}
                activeFileId={activeFileId}
                cesiumReady={cesiumReady}
                setCesiumReady={setCesiumReady}
                cameraMode={cameraMode}
                setCameraMode={setCameraMode}
                anyParsing={anyParsing}
                restoring={restoring}
            >
                {files.length > 0 && (
                    <div className="bim-file-tabs">
                        {files.map(f => (
                            <button
                                key={f.id}
                                className={`bim-file-tab ${f.id === activeFileId ? 'active' : ''}`}
                                onClick={() => {
                                    handleSelectFile(f.id);
                                    setShowResults(true);
                                }}
                            >
                                <span
                                    className="bim-tab-dot"
                                    style={{
                                        background: f.status === 'done' ? '#4ade80'
                                            : f.status === 'error' ? '#f87171' : '#f59e0b'
                                    }}
                                />
                                {f.name.length > 24 ? f.name.slice(0, 22) + '…' : f.name}
                            </button>
                        ))}
                    </div>
                )}
            </CesiumMap>

            {showResults && activeFile?.status === 'done' && (
                <div className="bim-right-panel">
                    <ValidationResultsPanel
                        file={activeFile}
                        onClose={() => setShowResults(false)}
                    />
                </div>
            )}

            {!showResults && activeFile?.status === 'done' && (
                <button className="bim-show-results-btn" onClick={() => setShowResults(true)}>
                    📊 Results
                </button>
            )}

            {placementModal && (
                <PlacementModal
                    files={placementModal.pendingItems}
                    detectedCoords={placementModal.detectedCoords}
                    onConfirm={handlePlacementConfirm}
                    onCancel={handlePlacementCancel}
                    onRequestMapPick={handleMapPickRequest}
                />
            )}

            {relocateModal && (() => {
                const rf = files.find(f => f.id === relocateModal.fileId);
                return (
                    <PlacementModal
                        files={rf ? [{ name: rf.name, size: rf.size }] : []}
                        detectedCoords={[rf?.siteCoords || null]}
                        initialAnchor={relocateModal.anchor}
                        isRelocate={true}
                        onConfirm={handleRelocateConfirm}
                        onCancel={handleRelocateCancel}
                        onRequestMapPick={handleMapPickRequest}
                    />
                );
            })()}
        </div>
    );
};

export default BimValidator;
