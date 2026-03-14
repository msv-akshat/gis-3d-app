import React, { Suspense, lazy, useRef, useState, useCallback } from 'react';
import * as Cesium from 'cesium';
import PlacementModal from './PlacementModal';
import RulesConfiguration from './RulesConfiguration';
import TopHeader from './TopHeader';
import LeftPanel from './LeftPanel';
import RightPanel from './RightPanel';
import LoginPanel from './LoginPanel';
import { buildRuleEntityMap, useBimFiles } from '../../hooks/useBimFiles';
import { focusElementsInViewer } from '../../utils/validationHelpers';
import { loadRuleConfig, saveRuleConfig, resetRuleConfig } from '../../validation/ruleConfig/defaultRuleConfig';
import { useAuth } from '../../context/AuthContext';
import { useAdmin } from '../../context/AdminContext';
import './styles/BimValidator.css';
import './styles/DashboardShell.css';

const IFCViewer3D = lazy(() => import('./IFCViewer3D'));

const BimValidator = () => {
    const viewerRef = useRef(null);
    const [cesiumReady, setCesiumReady] = useState(false);
    const [cameraMode, setCameraMode] = useState('free');
    const [showResults, setShowResults] = useState(false);
    const [showRulesConfig, setShowRulesConfig] = useState(false);
    const [showAuthPanel, setShowAuthPanel] = useState(false);
    const [viewerSelection, setViewerSelection] = useState(null);
    const [isolateSelection, setIsolateSelection] = useState(false);
    const [ruleConfig, setRuleConfig] = useState(() => loadRuleConfig());
    const [leftCollapsed, setLeftCollapsed] = useState(false);
    const [rightCollapsed, setRightCollapsed] = useState(false);
    const mapPickCallbackRef = useRef(null);
    const { user, isAuthenticated, logout } = useAuth();
    const { isAdmin } = useAdmin();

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
    } = useBimFiles(viewerRef, cesiumReady, ruleConfig);

    const updateRuleConfig = useCallback((updater) => {
        setRuleConfig(prev => {
            const next = typeof updater === 'function' ? updater(prev) : updater;
            saveRuleConfig(next);
            return next;
        });
    }, []);

    const handleCategoryToggle = useCallback((categoryName) => {
        updateRuleConfig(prev => ({
            ...prev,
            categories: {
                ...prev.categories,
                [categoryName]: !prev.categories[categoryName],
            },
        }));
    }, [updateRuleConfig]);

    const handleRuleToggle = useCallback((ruleId) => {
        updateRuleConfig(prev => ({
            ...prev,
            rules: {
                ...prev.rules,
                [ruleId]: !prev.rules[ruleId],
            },
        }));
    }, [updateRuleConfig]);

    const handleResetRuleConfig = useCallback(() => {
        const defaults = resetRuleConfig();
        setRuleConfig(defaults);
    }, []);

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
    const anyParsing = files.some(f => ['uploading', 'parsing', 'validating'].includes(f.status));

    const handleSelectEntityIds = useCallback((entityIds, tone = 'FAIL', label = 'Selected issue') => {
        if (!activeFile || !Array.isArray(entityIds) || entityIds.length === 0) return;
        const normalizedIds = Array.from(new Set(entityIds.filter(Boolean)));
        const nextSelection = {
            fileId: activeFile.id,
            entityIds: normalizedIds,
            tone,
            label,
        };
        setViewerSelection(nextSelection);
        focusElementsInViewer(viewerRef.current, activeFile, normalizedIds);
    }, [activeFile]);

    const handleSelectRuleEntities = useCallback((rule) => {
        if (!activeFile || !rule) return;
        const ruleEntityMap = buildRuleEntityMap(activeFile);
        const entityIds = ruleEntityMap[rule.ruleId] || [];
        handleSelectEntityIds(entityIds, 'FAIL', rule.title || 'Rule failure');
    }, [activeFile, handleSelectEntityIds]);

    const handleSelectClashEntities = useCallback((clash) => {
        if (!clash) return;
        handleSelectEntityIds([clash.idA, clash.idB], 'CLASH', 'Clash pair');
    }, [handleSelectEntityIds]);

    const handleToggleIsolation = useCallback(() => {
        setIsolateSelection((prev) => !prev);
    }, []);

    return (
        <div className="bim-validator">
            <TopHeader
                user={user}
                isAdmin={isAdmin}
                isAuthenticated={isAuthenticated}
                onOpenAuth={() => setShowAuthPanel(true)}
                onLogout={logout}
                onOpenRules={() => setShowRulesConfig(true)}
                fileCount={files.length}
            />

            <div className={`bv-layout${leftCollapsed ? ' left-collapsed' : ''}${rightCollapsed ? ' right-collapsed' : ''}`}>
                <LeftPanel
                    files={files}
                    activeFileId={activeFileId}
                    restoring={restoring}
                    onFilesAdded={handleFilesAdded}
                    onSelectFile={(id) => {
                        handleSelectFile(id);
                        setShowResults(true);
                    }}
                    onRemoveFile={handleRemoveFile}
                    onRelocate={handleRelocateFile}
                    onOpenRules={() => setShowRulesConfig(true)}
                    collapsed={leftCollapsed}
                    onToggleCollapse={() => setLeftCollapsed(prev => !prev)}
                />

                <Suspense fallback={<div className="bv-map-container"><div className="bv-map-notice"><span>Loading viewer module…</span></div></div>}>
                    <IFCViewer3D
                        viewerRef={viewerRef}
                        files={files}
                        activeFile={activeFile}
                        activeFileId={activeFileId}
                        cesiumReady={cesiumReady}
                        setCesiumReady={setCesiumReady}
                        cameraMode={cameraMode}
                        setCameraMode={setCameraMode}
                        anyParsing={anyParsing}
                        restoring={restoring}
                        showResults={showResults}
                        setShowResults={setShowResults}
                        onOpenRules={() => setShowRulesConfig(true)}
                        viewerSelection={viewerSelection}
                        isolateSelection={isolateSelection}
                        onToggleIsolation={handleToggleIsolation}
                    >
                        {files.length > 0 && (
                            <div className="bv-file-tabs">
                                {files.map(f => (
                                    <button
                                        key={f.id}
                                        className={`bv-file-tab ${f.id === activeFileId ? 'active' : ''}`}
                                        onClick={() => {
                                            handleSelectFile(f.id);
                                            setShowResults(true);
                                        }}
                                    >
                                        <span
                                            className="bv-file-tab__dot"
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
                    </IFCViewer3D>
                </Suspense>

                <RightPanel
                    file={activeFile}
                    files={files}
                    showResults={showResults}
                    onCloseResults={() => setShowResults(false)}
                    viewerSelection={viewerSelection}
                    isolateSelection={isolateSelection}
                    onSelectEntityIds={handleSelectEntityIds}
                    onSelectRuleEntities={handleSelectRuleEntities}
                    onSelectClashEntities={handleSelectClashEntities}
                    onToggleIsolation={handleToggleIsolation}
                    collapsed={rightCollapsed}
                    onToggleCollapse={() => setRightCollapsed(prev => !prev)}
                />
            </div>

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

            <LoginPanel
                isOpen={showAuthPanel}
                onClose={() => setShowAuthPanel(false)}
            />

            <RulesConfiguration
                isOpen={showRulesConfig}
                config={ruleConfig}
                onClose={() => setShowRulesConfig(false)}
                onCategoryToggle={handleCategoryToggle}
                onRuleToggle={handleRuleToggle}
                onReset={handleResetRuleConfig}
            />
        </div>
    );
};

export default BimValidator;
