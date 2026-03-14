import { useState, useCallback, useEffect, useRef } from 'react';
import * as Cesium from 'cesium';
import {
    uid, sampleGroundHeight,
    computeBoundingSphere, renderElementsOnMap,
    DEFAULT_ANCHOR, LANE_OFFSET_DEG, MPD_LAT, MPD_LON_AT_DEFAULT
} from '../utils/validationHelpers';
import { routeValidationOutcome } from '../services/workflow/approvalWorkflow';
import { createLogger } from '../services/logging/logger';
import { handleError } from '../services/errors/errorHandler';
import { getAuthToken } from '../utils/authStorage';
import { getFileProgress, uploadIfcFile, deleteFile, updateFilePlacement } from '../services/api/filesApi';
import { getValidationResults, startValidationRun } from '../services/api/validationApi';
import { useFileContext } from '../context/FileContext';
import { useAuth } from '../context/AuthContext';

function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function deriveAnchor({ placement, siteCoords, suggestedAnchor, filesRef }) {
    if (placement?.mode === 'latlon') {
        return {
            lon: placement.lon,
            lat: placement.lat,
            alt: placement.alt ?? 0,
            heading: placement.heading || 0,
            pitch: placement.pitch || 0,
            roll: placement.roll || 0,
            scale: placement.scale || 1.0,
        };
    }

    if (placement?.mode === 'xyz') {
        return {
            lon: DEFAULT_ANCHOR.lon + (placement.xOff || 0) / MPD_LON_AT_DEFAULT,
            lat: DEFAULT_ANCHOR.lat + (placement.yOff || 0) / MPD_LAT,
            alt: placement.zOff || 0,
            heading: placement.heading || 0,
            pitch: placement.pitch || 0,
            roll: placement.roll || 0,
            scale: placement.scale || 1.0,
        };
    }

    if (suggestedAnchor?.lat !== undefined && suggestedAnchor?.lon !== undefined) {
        return {
            lon: suggestedAnchor.lon,
            lat: suggestedAnchor.lat,
            alt: suggestedAnchor.alt || 0,
            heading: suggestedAnchor.heading || 0,
            pitch: suggestedAnchor.pitch || 0,
            roll: suggestedAnchor.roll || 0,
            scale: suggestedAnchor.scale || 1.0,
        };
    }

    if (siteCoords && (siteCoords.lat !== 0 || siteCoords.lon !== 0)) {
        return { lon: siteCoords.lon, lat: siteCoords.lat, alt: siteCoords.elevation || 0, heading: 0, pitch: 0, roll: 0, scale: 1.0 };
    }

    const existing = filesRef.current.filter((entry) => !entry.siteCoords && entry.status === 'done').length;
    return {
        lon: DEFAULT_ANCHOR.lon + existing * LANE_OFFSET_DEG,
        lat: DEFAULT_ANCHOR.lat,
        alt: 0,
        heading: placement?.heading || 0,
        pitch: placement?.pitch || 0,
        roll: placement?.roll || 0,
        scale: placement?.scale || 1.0,
    };
}

function normalizeBackendValidation(validationResponse) {
    const validationResult = validationResponse?.validationResult;
    const clashResult = validationResponse?.clashResult;
    const validationReport = validationResult?.report || {
        total: 0,
        passed: 0,
        failed: 0,
        clashes: clashResult?.summary?.total || 0,
        unitsConsistent: false,
        hasCRS: false,
        classSummary: {},
        failedElements: [],
        clashDetails: [],
        ifcVersion: validationResult?.ifcVersion || null,
        ruleResults: validationResult?.ruleResults || [],
        spatialIssues: validationResult?.spatialIssues || [],
        fileFormat: validationResult?.fileFormat || null,
        revitVersion: validationResult?.revitVersion || null,
        validationScope: validationResult?.validationScope || null,
        compliance: {
            totalRules: validationResult?.summary?.totalRules || 0,
            passedRules: validationResult?.summary?.passed || 0,
            failedRules: validationResult?.summary?.failed || 0,
            acceptanceCriteriaMet: validationResult?.summary?.status === 'PASS',
        },
    };

    const byPair = clashResult?.byPair || [];
    return {
        elements: validationResult?.elements || [],
        siteCoords: validationResult?.siteCoords || null,
        disciplineCounts: validationResult?.disciplineCounts || {},
        validationReport,
        clashReport: {
            byPair,
            allClashes: byPair.flatMap((pair) => pair.clashes || []),
            summary: clashResult?.summary || { total: 0, byPair: {} },
        },
        anchorRecommendation: validationResult?.anchorRecommendation || null,
        fileFormat: validationResult?.fileFormat || validationReport.fileFormat || null,
        revitVersion: validationResult?.revitVersion || validationReport.revitVersion || null,
        validationScope: validationResult?.validationScope || validationReport.validationScope || null,
    };
}

export function buildRuleEntityMap(file) {
    const ruleResults = file?.validationReport?.ruleResults || [];
    return ruleResults.reduce((accumulator, rule) => {
        const fromEntityIds = Array.isArray(rule.entityIds) ? rule.entityIds : [];
        const fromSample = Array.isArray(rule.meta?.sample)
            ? rule.meta.sample.flatMap((entry) => {
                if (typeof entry === 'string') return [entry];
                if (entry && typeof entry === 'object') return [entry.original, entry.duplicate].filter(Boolean);
                return [];
            })
            : [];

        const entityIds = Array.from(new Set([...fromEntityIds, ...fromSample].filter(Boolean)));
        accumulator[rule.ruleId] = entityIds;
        return accumulator;
    }, {});
}

async function pollValidationUntilComplete({ fileId, token, onProgress }) {
    for (let attempt = 0; attempt < 120; attempt += 1) {
        const progressState = await getFileProgress(fileId, token);
        onProgress(progressState);

        if (progressState.validationStatus === 'validated' || progressState.validationStatus === 'error') {
            return progressState;
        }

        await delay(1500);
    }

    throw new Error('Validation polling timed out');
}

export function useBimFiles(viewerRef, cesiumReady, ruleConfig) {
    const {
        files, setFiles, activeFileId, setActiveFileId,
        restoring, setRestoring, filesRef,
        fetchUserFiles, fetchValidation,
    } = useFileContext();
    const [placementModal, setPlacementModal] = useState(null);
    const [relocateModal, setRelocateModal] = useState(null);
    const loggerRef = useRef(createLogger('workflow:file-processing'));
    const { isAuthenticated } = useAuth();

    // ── Core processing: upload + backend validate + render ──────────────────
    const processFiles = useCallback(async (fileItems, isRestore = false) => {
        const fileRecords = fileItems.map(fi => ({
            id: fi.id,
            name: fi.name,
            fileFormat: /\.rvt$/i.test(fi.name) ? 'REVIT' : 'IFC',
            size: fi.size,
            status: 'uploading',
            progress: 0,
            elements: [],
            siteCoords: null,
            anchor: null,
            cesiumEntities: [],
            disciplineCounts: {},
            validationReport: null,
            clashReport: null,
            route: null,
            boundingSphere: null,
            errorMsg: null,
        }));

        setFiles(prev => {
            const next = [...prev, ...fileRecords];
            filesRef.current = next;
            return next;
        });

        for (let i = 0; i < fileItems.length; i++) {
            const fi = fileItems[i];
            const rec = fileRecords[i];

            try {
                const authToken = getAuthToken();
                if (!authToken) {
                    throw new Error('Login is required before uploading and validating BIM files');
                }

                loggerRef.current.info('Started processing BIM file', { fileName: rec.name, fileId: rec.id });
                setFiles(prev => {
                    const next = prev.map(f => f.id === rec.id ? { ...f, progress: 10, status: 'uploading' } : f);
                    filesRef.current = next;
                    return next;
                });

                const uploadResponse = await uploadIfcFile({
                    file: fi.file,
                    anchor: fi.placementOverride?.mode === 'latlon' ? {
                        lat: fi.placementOverride.lat,
                        lon: fi.placementOverride.lon,
                        alt: fi.placementOverride.alt,
                        heading: fi.placementOverride.heading,
                        pitch: fi.placementOverride.pitch,
                        roll: fi.placementOverride.roll,
                        scale: fi.placementOverride.scale,
                    } : null,
                    token: authToken,
                });

                const backendFileId = uploadResponse?.file?._id || uploadResponse?.file?.id;
                const backendFormat = uploadResponse?.file?.fileFormat;
                if (!backendFileId) {
                    throw new Error('Backend upload did not return a file identifier');
                }

                setFiles(prev => {
                    const next = prev.map(f => f.id === rec.id
                        ? { ...f, backendFileId, fileFormat: backendFormat || f.fileFormat, status: 'validating', progress: 20 }
                        : f);
                    filesRef.current = next;
                    return next;
                });

                await startValidationRun({
                    fileId: backendFileId,
                    placement: fi.placementOverride,
                    ruleConfig,
                    token: authToken,
                });

                await pollValidationUntilComplete({
                    fileId: backendFileId,
                    token: authToken,
                    onProgress: (progressState) => {
                        setFiles(prev => {
                            const next = prev.map(f => f.id === rec.id ? {
                                ...f,
                                status: progressState.validationStatus === 'error' ? 'error' : 'validating',
                                progress: progressState.progress?.validation ?? f.progress,
                            } : f);
                            filesRef.current = next;
                            return next;
                        });
                    },
                });

                const validationResponse = await getValidationResults(backendFileId, authToken);
                const backendData = normalizeBackendValidation(validationResponse);
                const elements = backendData.elements;
                const siteCoords = backendData.siteCoords;
                const validationReport = backendData.validationReport;
                const clashReport = backendData.clashReport;
                const disciplineCounts = backendData.disciplineCounts;

                let anchor = deriveAnchor({
                    placement: fi.placementOverride,
                    siteCoords,
                    suggestedAnchor: backendData.anchorRecommendation,
                    filesRef,
                });

                const sampledAlt = await sampleGroundHeight(viewerRef.current, anchor.lon, anchor.lat);
                if (sampledAlt !== null) {
                    anchor = { ...anchor, alt: sampledAlt };
                } else if (anchor.alt === 0) {
                    anchor = { ...anchor, alt: DEFAULT_ANCHOR.alt };
                }

                const cesiumEntities = renderElementsOnMap(viewerRef.current, elements, anchor);
                const route = routeValidationOutcome(validationReport);
                const boundingSphere = computeBoundingSphere(elements, anchor);

                setFiles(prev => {
                    const next = prev.map(f => f.id === rec.id ? {
                        ...f,
                        status: 'done',
                        progress: 100,
                        fileFormat: backendData.fileFormat || f.fileFormat,
                        elements,
                        siteCoords,
                        anchor,
                        cesiumEntities,
                        disciplineCounts,
                        validationReport,
                        clashReport,
                        backendFileId,
                        route,
                        boundingSphere,
                    } : f);
                    filesRef.current = next;
                    return next;
                });

                loggerRef.current.info('Completed processing BIM file', {
                    fileName: rec.name,
                    elements: elements.length,
                    clashes: clashReport.summary.total,
                    routedTo: route.routedTo,
                });

                setActiveFileId(prev => prev === null ? rec.id : prev);

                if (viewerRef.current && boundingSphere) {
                    viewerRef.current.camera.flyToBoundingSphere(boundingSphere, {
                        offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(-50), boundingSphere.radius * 3),
                        duration: 1.8,
                    });
                }

            } catch (err) {
                const normalized = handleError(err, { fileName: rec.name, fileId: rec.id });
                setFiles(prev => {
                    const next = prev.map(f => f.id === rec.id ? {
                        ...f,
                        status: 'error',
                        progress: 100,
                        errorMsg: normalized.message || 'Parse failed',
                    } : f);
                    filesRef.current = next;
                    return next;
                });
            }
        }
    }, [viewerRef, ruleConfig]);

    // ── Restore validated files from backend on mount ───────────────────────
    useEffect(() => {
        if (!cesiumReady) return;

        if (!isAuthenticated) {
            setRestoring(false);
            return;
        }

        let cancelled = false;
        setRestoring(true);

        async function restore() {
            try {
                const token = getAuthToken();
                const backendFiles = await fetchUserFiles();

                if (backendFiles.length === 0) {
                    if (!cancelled) setRestoring(false);
                    return;
                }

                const restored = [];
                for (const bf of backendFiles) {
                    if (cancelled) return;
                    try {
                        // For validated files, fetch full validation data and render on map
                        if (bf.validationStatus === 'validated') {
                            const validationResponse = await getValidationResults(bf._id, token);
                            const backendData = normalizeBackendValidation(validationResponse);
                            const siteCoords = backendData.siteCoords
                                || (bf.location?.latitude != null
                                    ? { lat: bf.location.latitude, lon: bf.location.longitude, elevation: 0 }
                                    : null);

                            let anchor = deriveAnchor({
                                placement: null,
                                siteCoords,
                                suggestedAnchor: backendData.anchorRecommendation,
                                filesRef: { current: restored },
                            });

                            const sampledAlt = await sampleGroundHeight(viewerRef.current, anchor.lon, anchor.lat);
                            if (sampledAlt !== null) {
                                anchor = { ...anchor, alt: sampledAlt };
                            } else if (anchor.alt === 0) {
                                anchor = { ...anchor, alt: DEFAULT_ANCHOR.alt };
                            }

                            const cesiumEntities = renderElementsOnMap(viewerRef.current, backendData.elements, anchor);
                            const route = routeValidationOutcome(backendData.validationReport);
                            const boundingSphere = computeBoundingSphere(backendData.elements, anchor);

                            restored.push({
                                id: bf._id,
                                backendFileId: bf._id,
                                name: bf.fileName,
                                size: bf.fileSize,
                                fileFormat: backendData.fileFormat || bf.fileFormat || 'IFC',
                                status: 'done',
                                progress: 100,
                                elements: backendData.elements,
                                siteCoords,
                                anchor,
                                cesiumEntities,
                                disciplineCounts: backendData.disciplineCounts,
                                validationReport: backendData.validationReport,
                                clashReport: backendData.clashReport,
                                route,
                                boundingSphere,
                                errorMsg: null,
                            });
                        } else {
                            // For uploaded / validating / error files, just show them in the list
                            const statusMap = {
                                uploaded: 'uploading',
                                validating: 'validating',
                                error: 'error',
                            };
                            restored.push({
                                id: bf._id,
                                backendFileId: bf._id,
                                name: bf.fileName,
                                size: bf.fileSize,
                                status: statusMap[bf.validationStatus] || 'uploading',
                                progress: bf.uploadProgress || 100,
                                elements: [],
                                siteCoords: null,
                                anchor: null,
                                cesiumEntities: [],
                                disciplineCounts: {},
                                validationReport: null,
                                clashReport: null,
                                route: null,
                                boundingSphere: null,
                                errorMsg: bf.validationStatus === 'error' ? 'Validation failed on previous run' : null,
                            });
                        }
                    } catch (fileErr) {
                        loggerRef.current.warn('Skipped file during restore', { fileId: bf._id, error: fileErr.message });
                    }
                }

                if (!cancelled && restored.length > 0) {
                    setFiles(prev => {
                        const next = [...prev, ...restored];
                        filesRef.current = next;
                        return next;
                    });
                    setActiveFileId(prev => prev === null ? restored[0].id : prev);

                    const firstWithSphere = restored.find(r => r.boundingSphere);
                    if (viewerRef.current && firstWithSphere?.boundingSphere) {
                        viewerRef.current.camera.flyToBoundingSphere(firstWithSphere.boundingSphere, {
                            offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(-50), firstWithSphere.boundingSphere.radius * 3),
                            duration: 1.8,
                        });
                    }

                    loggerRef.current.info('Restored files from backend', { count: restored.length });
                }
            } catch (err) {
                loggerRef.current.warn('File restore failed', { error: err.message });
            } finally {
                if (!cancelled) setRestoring(false);
            }
        }

        restore();
        return () => { cancelled = true; };
    }, [cesiumReady, isAuthenticated]);

    // ── Handle new file uploads → show placement modal without client parse ──
    const handleFilesAdded = useCallback(async (newFiles) => {
        const items = Array.from(newFiles).map((file) => ({
            id: uid(),
            name: file.name,
            size: file.size,
            file,
        }));
        const detectedCoords = items.map(() => null);
        setPlacementModal({ pendingItems: items, detectedCoords });
    }, []);

    const handlePlacementConfirm = useCallback(async (placement) => {
        const { pendingItems, detectedCoords } = placementModal;
        setPlacementModal(null);
        const itemsWithPlacement = pendingItems.map((it, i) => ({
            ...it,
            placementOverride: placement,
            detectedSiteCoords: detectedCoords[i],
        }));
        await processFiles(itemsWithPlacement, false);
    }, [placementModal, processFiles]);

    const handlePlacementCancel = useCallback(() => {
        setPlacementModal(null);
    }, []);

    // ── Open relocate modal for a loaded file ─────────────────────────────
    const handleRelocateFile = useCallback((fileId) => {
        const file = filesRef.current.find(f => f.id === fileId);
        if (!file) return;
        setRelocateModal({ fileId, anchor: file.anchor });
    }, []);

    const handleRelocateConfirm = useCallback(async (placement) => {
        const { fileId } = relocateModal;
        setRelocateModal(null);

        const file = filesRef.current.find(f => f.id === fileId);
        if (!file || !file.elements) return;

        if (file.cesiumEntities && viewerRef.current) {
            file.cesiumEntities.forEach(e => {
                try { viewerRef.current.entities.remove(e); } catch (_) { }
            });
        }

        let newAnchor;
        if (placement.mode === 'latlon') {
            newAnchor = { lon: placement.lon, lat: placement.lat, alt: placement.alt ?? 0 };
        } else if (placement.mode === 'xyz') {
            newAnchor = {
                lon: DEFAULT_ANCHOR.lon + placement.xOff / MPD_LON_AT_DEFAULT,
                lat: DEFAULT_ANCHOR.lat + placement.yOff / MPD_LAT,
                alt: placement.zOff,
            };
        } else {
            newAnchor = { ...file.anchor };
        }

        newAnchor.heading = placement.heading || 0;
        newAnchor.pitch = placement.pitch || 0;
        newAnchor.roll = placement.roll || 0;
        newAnchor.scale = placement.scale || 1.0;

        if (!newAnchor.alt || newAnchor.alt === 0) {
            const sampledAlt = await sampleGroundHeight(viewerRef.current, newAnchor.lon, newAnchor.lat);
            newAnchor.alt = sampledAlt ?? DEFAULT_ANCHOR.alt;
        }

        try {
            const token = getAuthToken();
            if (token && file.backendFileId) {
                await updateFilePlacement(file.backendFileId, {
                    latitude: newAnchor.lat,
                    longitude: newAnchor.lon,
                    altitude: newAnchor.alt,
                    heading: newAnchor.heading,
                    pitch: newAnchor.pitch,
                    roll: newAnchor.roll,
                    scale: newAnchor.scale
                }, token);
                loggerRef.current.info('Updated file placement on backend', { fileId: file.backendFileId });
            }
        } catch (err) {
            loggerRef.current.warn('Failed to update backend placement', { fileId: file.backendFileId, error: err.message });
        }

        const newEntities = renderElementsOnMap(viewerRef.current, file.elements, newAnchor);
        const newBoundingSphere = computeBoundingSphere(file.elements, newAnchor);

        setFiles(prev => {
            const next = prev.map(f => f.id === fileId ? {
                ...f,
                anchor: newAnchor,
                cesiumEntities: newEntities,
                boundingSphere: newBoundingSphere,
            } : f);
            filesRef.current = next;
            return next;
        });

        if (viewerRef.current && newBoundingSphere) {
            viewerRef.current.camera.flyToBoundingSphere(newBoundingSphere, {
                offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(-50), newBoundingSphere.radius * 3),
                duration: 1.5,
            });
        }
    }, [relocateModal, viewerRef]);

    const handleRelocateCancel = useCallback(() => {
        setRelocateModal(null);
    }, []);

    // ── Select a file → fly camera to it ────────────────────────────────────
    const handleSelectFile = useCallback((fileId) => {
        setActiveFileId(fileId);
        const file = filesRef.current.find(f => f.id === fileId);
        if (file?.boundingSphere && viewerRef.current) {
            viewerRef.current.camera.flyToBoundingSphere(file.boundingSphere, {
                offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(-50), file.boundingSphere.radius * 3),
                duration: 1.5,
            });
        }
    }, [viewerRef]);

    // ── Remove a file (from map + DB + disk) ─────────────────────────────────
    const handleRemoveFile = useCallback(async (fileId) => {
        const file = filesRef.current.find(f => f.id === fileId);
        if (file?.cesiumEntities && viewerRef.current) {
            file.cesiumEntities.forEach(e => {
                try { viewerRef.current.entities.remove(e); } catch (_) { }
            });
        }

        // Delete from backend DB + disk
        const backendId = file?.backendFileId || fileId;
        const token = getAuthToken();
        if (token && backendId) {
            try {
                await deleteFile(backendId, token);
                loggerRef.current.info('Deleted file from backend', { fileId: backendId });
            } catch (err) {
                loggerRef.current.warn('Backend delete failed', { fileId: backendId, error: err.message });
            }
        }

        setFiles(prev => {
            const next = prev.filter(f => f.id !== fileId);
            filesRef.current = next;
            return next;
        });
        setActiveFileId(prev => prev === fileId ? null : prev);
    }, [viewerRef]);


    return {
        files,
        activeFileId,
        setActiveFileId,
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
    };
}
