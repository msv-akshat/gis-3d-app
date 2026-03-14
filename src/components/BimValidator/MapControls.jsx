import React from 'react';

const MapControls = ({ activeFile, cameraMode, onToggleCameraMode, onOpenRules, onToggleResults, showResults, onFocusActiveModel, viewerSelection, isolateSelection, onToggleIsolation }) => (
    <div className="bv-map-toolbar">
        <button
            className={`bv-btn bv-btn--sm${cameraMode === 'orbit' ? ' active' : ''}`}
            onClick={onToggleCameraMode}
            title={cameraMode === 'orbit' ? 'Switch to Free Camera' : 'Orbit Active Model'}
        >
            {cameraMode === 'orbit' ? '🔄 Orbit' : '🌐 Free'}
        </button>
        <button className="bv-btn bv-btn--sm" onClick={onFocusActiveModel} disabled={!activeFile?.boundingSphere} title="Focus on active model">
            🎯 Focus
        </button>
        <button className="bv-btn bv-btn--sm" onClick={onToggleResults} disabled={!activeFile || activeFile.status !== 'done'} title="Toggle validation results">
            {showResults ? '📊 Hide' : '📊 Results'}
        </button>
        <button className="bv-btn bv-btn--sm" onClick={onToggleIsolation} disabled={!viewerSelection?.entityIds?.length} title="Isolate/show selection">
            {isolateSelection ? '👁 All' : '🔍 Isolate'}
        </button>
    </div>
);

export default MapControls;