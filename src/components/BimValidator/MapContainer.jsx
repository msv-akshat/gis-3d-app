import React from 'react';
import * as Cesium from 'cesium';
import CesiumMap from './CesiumMap';
import MapControls from './MapControls';

const MapContainer = ({
    viewerRef,
    files,
    activeFile,
    activeFileId,
    cesiumReady,
    setCesiumReady,
    cameraMode,
    setCameraMode,
    anyParsing,
    restoring,
    showResults,
    setShowResults,
    onOpenRules,
    viewerSelection,
    isolateSelection,
    onToggleIsolation,
    children,
}) => {
    const handleFocusActiveModel = () => {
        if (!viewerRef.current || !activeFile?.boundingSphere) return;
        viewerRef.current.camera.flyToBoundingSphere(activeFile.boundingSphere, {
            offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(-50), activeFile.boundingSphere.radius * 2.75),
            duration: 1.4,
        });
    };

    return (
        <div className="bv-map-container">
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
                viewerSelection={viewerSelection}
                isolateSelection={isolateSelection}
            >
                {children}
                <MapControls
                    activeFile={activeFile}
                    cameraMode={cameraMode}
                    onToggleCameraMode={() => setCameraMode((prev) => prev === 'free' ? 'orbit' : 'free')}
                    onOpenRules={onOpenRules}
                    onToggleResults={() => setShowResults((prev) => !prev)}
                    showResults={showResults}
                    onFocusActiveModel={handleFocusActiveModel}
                    viewerSelection={viewerSelection}
                    isolateSelection={isolateSelection}
                    onToggleIsolation={onToggleIsolation}
                />
            </CesiumMap>
        </div>
    );
};

export default MapContainer;