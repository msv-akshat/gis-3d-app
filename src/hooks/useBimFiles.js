import { useState, useCallback, useEffect, useRef } from 'react';
import * as Cesium from 'cesium';
import { parseIfcBuffer, peekIfcSiteCoords } from '../utils/ifcParser';
import { detectClashesByDiscipline } from '../utils/clashDetection';
import { saveFileToStorage, loadAllFromStorage, deleteFileFromStorage } from '../utils/fileStorage';
import {
    uid, buildValidationReport, sampleGroundHeight,
    computeBoundingSphere, renderElementsOnMap,
    DEFAULT_ANCHOR, LANE_OFFSET_DEG, MPD_LAT, MPD_LON_AT_DEFAULT
} from '../utils/validationHelpers';

export function useBimFiles(viewerRef, cesiumReady) {
    const [files, setFiles] = useState([]);
    const [activeFileId, setActiveFileId] = useState(null);
    const [restoring, setRestoring] = useState(false);
    const [placementModal, setPlacementModal] = useState(null);
    const [relocateModal, setRelocateModal] = useState(null);

    const filesRef = useRef([]);

    // ── Core processing: parse + validate + render ───────────────────────────
    const processFiles = useCallback(async (fileItems, isRestore = false) => {
        const fileRecords = fileItems.map(fi => ({
            id: fi.id,
            name: fi.name,
            size: fi.size,
            status: 'parsing',
            elements: [],
            siteCoords: null,
            anchor: null,
            cesiumEntities: [],
            disciplineCounts: {},
            validationReport: null,
            clashReport: null,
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
                const buffer = fi.buffer instanceof ArrayBuffer ? fi.buffer : await fi.file.arrayBuffer();
                const { elements, siteCoords } = await parseIfcBuffer(buffer);

                // Determine geographic anchor
                let anchor;
                const po = fi.placementOverride;

                if (po && po.mode === 'latlon') {
                    anchor = { lon: po.lon, lat: po.lat, alt: (po.alt !== null && po.alt !== undefined) ? po.alt : 0 };
                } else if (po && po.mode === 'xyz') {
                    anchor = {
                        lon: DEFAULT_ANCHOR.lon + po.xOff / MPD_LON_AT_DEFAULT,
                        lat: DEFAULT_ANCHOR.lat + po.yOff / MPD_LAT,
                        alt: po.zOff,
                    };
                } else if (siteCoords && (siteCoords.lat !== 0 || siteCoords.lon !== 0)) {
                    anchor = { lon: siteCoords.lon, lat: siteCoords.lat, alt: siteCoords.elevation || 0 };
                } else {
                    const existing = filesRef.current.filter(f => !f.siteCoords && f.status === 'done').length;
                    anchor = {
                        lon: DEFAULT_ANCHOR.lon + existing * LANE_OFFSET_DEG,
                        lat: DEFAULT_ANCHOR.lat,
                        alt: 0,
                    };
                }

                if (po) {
                    anchor.heading = po.heading || 0;
                    anchor.pitch = po.pitch || 0;
                    anchor.roll = po.roll || 0;
                    anchor.scale = po.scale || 1.0;
                } else {
                    anchor.heading = 0; anchor.pitch = 0; anchor.roll = 0; anchor.scale = 1.0;
                }

                const sampledAlt = await sampleGroundHeight(viewerRef.current, anchor.lon, anchor.lat);
                if (sampledAlt !== null) {
                    anchor.alt = sampledAlt;
                } else if (anchor.alt === 0) {
                    anchor.alt = DEFAULT_ANCHOR.alt;
                }

                console.log(`📍 Final anchor for "${rec.name}": lon=${anchor.lon.toFixed(4)}, lat=${anchor.lat.toFixed(4)}, alt=${anchor.alt.toFixed(1)}`);

                if (!isRestore) {
                    await saveFileToStorage(rec.id, rec.name, rec.size, buffer, anchor);
                }

                const cesiumEntities = renderElementsOnMap(viewerRef.current, elements, anchor);

                const disciplineCounts = elements.reduce((acc, el) => {
                    acc[el.discipline] = (acc[el.discipline] || 0) + 1;
                    return acc;
                }, {});

                const validationReport = buildValidationReport(elements);
                const clashReport = detectClashesByDiscipline(elements);
                validationReport.clashes = clashReport.summary.total;
                const boundingSphere = computeBoundingSphere(elements, anchor);

                setFiles(prev => {
                    const next = prev.map(f => f.id === rec.id ? {
                        ...f,
                        status: 'done',
                        elements,
                        siteCoords,
                        anchor,
                        cesiumEntities,
                        disciplineCounts,
                        validationReport,
                        clashReport,
                        boundingSphere,
                    } : f);
                    filesRef.current = next;
                    return next;
                });

                setActiveFileId(prev => prev === null ? rec.id : prev);

                if (viewerRef.current && boundingSphere) {
                    viewerRef.current.camera.flyToBoundingSphere(boundingSphere, {
                        offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(-50), boundingSphere.radius * 3),
                        duration: 1.8,
                    });
                }

            } catch (err) {
                console.error('❌ Error processing IFC file:', err);
                setFiles(prev => {
                    const next = prev.map(f => f.id === rec.id ? {
                        ...f, status: 'error', errorMsg: err.message || 'Parse failed',
                    } : f);
                    filesRef.current = next;
                    return next;
                });
            }
        }
    }, [viewerRef]);

    // ── Restore files from IndexedDB on startup ──────────────────────────────
    useEffect(() => {
        if (!cesiumReady) return;
        (async () => {
            setRestoring(true);
            const saved = await loadAllFromStorage();
            if (saved.length > 0) {
                console.log(`📦 Restoring ${saved.length} file(s) from storage…`);
                saved.sort((a, b) => a.savedAt - b.savedAt);
                await processFiles(saved.map(s => ({ id: s.id, name: s.name, size: s.size, buffer: s.buffer })), true);
            }
            setRestoring(false);
        })();
    }, [cesiumReady, processFiles]);

    // ── Handle new file uploads → peek coords → show modal ───────────────────
    const handleFilesAdded = useCallback(async (newFiles) => {
        const items = [];
        for (const file of newFiles) {
            const buffer = await file.arrayBuffer();
            items.push({ id: uid(), name: file.name, size: file.size, buffer });
        }
        const detectedCoords = await Promise.all(
            items.map(it => peekIfcSiteCoords(it.buffer).catch(() => null))
        );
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
        for (const it of itemsWithPlacement) {
            await saveFileToStorage(it.id, it.name, it.size, it.buffer);
        }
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

        if (file.buffer) {
            await saveFileToStorage(file.id, file.name, file.size, file.buffer, newAnchor);
        }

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

    // ── Remove a file (from map + IndexedDB) ─────────────────────────────────
    const handleRemoveFile = useCallback(async (fileId) => {
        const file = filesRef.current.find(f => f.id === fileId);
        if (file?.cesiumEntities && viewerRef.current) {
            file.cesiumEntities.forEach(e => {
                try { viewerRef.current.entities.remove(e); } catch (_) { }
            });
        }
        await deleteFileFromStorage(fileId);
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
