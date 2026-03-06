import React, { useEffect, useRef, useState } from 'react';
import * as Cesium from 'cesium';
import 'cesium/Build/Cesium/Widgets/widgets.css';

// Import refactored UI Components
import MapControls from './UI/MapControls';
import IfcClassesPanel from './UI/IfcClassesPanel';
import FeatureInfoPanel from './UI/FeatureInfoPanel';
import BimValidationDashboard from './UI/BimValidationDashboard';
import ClashDetectionPanel from './UI/ClashDetectionPanel';

const CESIUM_TOKEN = import.meta.env.VITE_CESIUM_ION_TOKEN;
const BIM_ASSET_ID = 4444779;
// Rajasthan Desert coordinates for a barren land area
const TARGET_PLACEMENTS = [
  { lon: 71.9269, lat: 27.0238, height: 0, scale: 0.4 },
  { lon: 71.9275, lat: 27.0242, height: 0, scale: 0.4 },
  { lon: 71.9262, lat: 27.0234, height: 0, scale: 0.4 },
  { lon: 71.9280, lat: 27.0230, height: 0, scale: 0.4 },
  { lon: 71.9260, lat: 27.0245, height: 0, scale: 0.4 }
];

if (CESIUM_TOKEN) {
  Cesium.Ion.defaultAccessToken = CESIUM_TOKEN;
}

const CesiumBimTileset = () => {
  const cesiumContainer = useRef(null);
  const viewerRef = useRef(null);
  const tilesetsRef = useRef([]); // Array to store multiple tileset instances
  const photorealRef = useRef(null);
  const originalModelMatricesRef = useRef([]);
  const trackedEntityRef = useRef(null);
  const handlerRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [showBounds, setShowBounds] = useState(false);
  const [tilesetInfo, setTilesetInfo] = useState(null);
  const [photorealEnabled, setPhotorealEnabled] = useState(false);
  const [lockCamera, setLockCamera] = useState(true);
  const [optionsVisible, setOptionsVisible] = useState(true);
  const [selectedFeatureInfo, setSelectedFeatureInfo] = useState(null);
  const [ifcClassData, setIfcClassData] = useState(null);
  const [showIfcPanel, setShowIfcPanel] = useState(true); // Open by default
  const [ifcClassesLoading, setIfcClassesLoading] = useState(false);
  const [highlightedClass, setHighlightedClass] = useState(null);
  const [dominantIfcProp, setDominantIfcProp] = useState(null);
  const [validationReport, setValidationReport] = useState(null);
  const [showValidationPanel, setShowValidationPanel] = useState(false);
  const [showClashPanel, setShowClashPanel] = useState(false);
  const [zOffset, setZOffset] = useState(-1.5);

  // Measurement Tool State
  const [measureMode, setMeasureMode] = useState('none'); // 'none', 'distance', 'area'
  const [measurementDistance, setMeasurementDistance] = useState(0);
  const [measurementArea, setMeasurementArea] = useState(0);

  const groundHeightsRef = useRef(Array(TARGET_PLACEMENTS.length).fill(null));
  const measureModeRef = useRef('none');
  const measurementPointsRef = useRef([]);
  const measurementEntitiesRef = useRef([]);
  const selectedFeatureRef = useRef(null); // Track the currently highlighted feature
  const originalFeatureColorRef = useRef(null); // Store its original color

  // Sync state to ref for access in Cesium event handlers
  useEffect(() => {
    measureModeRef.current = measureMode;
  }, [measureMode]);

  useEffect(() => {
    console.log('🏗️ CesiumBimTileset mounted');
    if (cesiumContainer.current && !viewerRef.current) {
      initCesium();
    }

    return () => {
      if (handlerRef.current && !handlerRef.current.isDestroyed()) {
        handlerRef.current.destroy();
        handlerRef.current = null;
      }
      if (viewerRef.current && !viewerRef.current.isDestroyed()) {
        viewerRef.current.destroy();
        viewerRef.current = null;
      }
    };
  }, []);

  const createBaseImagery = async () => {
    return new Cesium.OpenStreetMapImageryProvider({
      url: 'https://tile.openstreetmap.org/'
    });
  };

  const initCesium = async () => {
    try {
      if (!CESIUM_TOKEN) {
        setErrorMessage('Missing VITE_CESIUM_ION_TOKEN. Add it to your .env file.');
        setLoading(false);
        return;
      }

      const baseImagery = await createBaseImagery();

      if (cesiumContainer.current) {
        cesiumContainer.current.innerHTML = '';
      }

      viewerRef.current = new Cesium.Viewer(cesiumContainer.current, {
        imageryProvider: baseImagery,
        baseLayerPicker: false,
        geocoder: false,
        homeButton: false,
        sceneModePicker: true,
        navigationHelpButton: false,
        animation: false,
        timeline: false,
        fullscreenButton: false,
        vrButton: false,
        infoBox: false,
        selectionIndicator: false,
        useBrowserRecommendedResolution: true,
        resolutionScale: 1,
      });

      viewerRef.current.imageryLayers.removeAll();
      viewerRef.current.imageryLayers.addImageryProvider(baseImagery);
      viewerRef.current.scene.requestRenderMode = false;
      viewerRef.current.scene.requestRender();
      viewerRef.current.scene.globe.show = true;
      viewerRef.current.scene.globe.depthTestAgainstTerrain = true;
      viewerRef.current.scene.postProcessStages.fxaa.enabled = true;
      viewerRef.current.cesiumWidget.creditContainer.style.display = 'none';

      const controller = viewerRef.current.scene.screenSpaceCameraController;
      controller.enableInputs = true;
      controller.enableRotate = true;
      controller.enableZoom = true;
      controller.enableTilt = true;
      controller.enableLook = true;
      controller.minimumZoomDistance = 1;
      controller.maximumZoomDistance = 1e9;
      controller.enableTranslate = !lockCamera;

      // Auto-enable Google Photorealistic 3D Tiles FIRST for real-world 3D look
      try {
        photorealRef.current = await Cesium.createGooglePhotorealistic3DTileset();
        viewerRef.current.scene.primitives.add(photorealRef.current);
        viewerRef.current.scene.globe.show = false;
        setPhotorealEnabled(true);
      } catch (photoErr) {
        console.warn('⚠️ Could not load photorealistic tiles, falling back to globe:', photoErr);
      }

      // Add multiple BIM tilesets
      tilesetsRef.current = [];
      originalModelMatricesRef.current = [];
      const spheres = [];

      for (let i = 0; i < TARGET_PLACEMENTS.length; i++) {
        const ts = await Cesium.Cesium3DTileset.fromIonAssetId(BIM_ASSET_ID);
        ts.maximumScreenSpaceError = 2;
        ts.dynamicScreenSpaceError = true;
        ts.cullRequestsWhileMoving = false;
        ts.cullWithChildrenBounds = false;
        ts.preloadWhenHidden = true;
        ts.preloadFlightDestinations = true;
        viewerRef.current.scene.primitives.add(ts);

        await ts.readyPromise;
        tilesetsRef.current.push(ts);
        originalModelMatricesRef.current.push(Cesium.Matrix4.clone(ts.modelMatrix, new Cesium.Matrix4()));

        if (ts.boundingSphere) {
          spheres.push(ts.boundingSphere);
        }
      }

      // Place the towers
      await applyPlacement();

      if (spheres.length > 0) {
        // Collect bounding info for the first one for UI display
        setTilesetInfo({
          radius: Math.round(spheres[0].radius),
          center: {
            x: Math.round(spheres[0].center.x),
            y: Math.round(spheres[0].center.y),
            z: Math.round(spheres[0].center.z),
          }
        });
      }

      // Setup click handler for feature inspection
      setupClickHandler();

      // Extract IFC classes after all tiles load
      extractIfcClasses();

      await focusTileset();
      setLoading(false);
    } catch (error) {
      console.error('❌ BIM tileset load error:', error);
      setErrorMessage(error?.message || 'Failed to load BIM tileset.');
      setLoading(false);
    }
  };

  const applyPlacement = async () => {
    if (tilesetsRef.current.length === 0) return;

    for (let i = 0; i < TARGET_PLACEMENTS.length; i++) {
      const placement = TARGET_PLACEMENTS[i];
      const tileset = tilesetsRef.current[i];
      if (!tileset) continue;

      await tileset.readyPromise;

      // Restore original matrix
      tileset.modelMatrix = Cesium.Matrix4.clone(originalModelMatricesRef.current[i]);

      const sphere = tileset.boundingSphere;
      const originalCenter = Cesium.Cartesian3.clone(sphere.center);
      const radius = sphere.radius;

      let groundHeight = groundHeightsRef.current[i] !== null ? groundHeightsRef.current[i] : placement.height;

      if (groundHeightsRef.current[i] === null && (photorealEnabled || photorealRef.current)) {
        try {
          if (i === 0) { // Fly camera once to the first target to load terrain
            const flyTarget = Cesium.Cartesian3.fromDegrees(
              TARGET_PLACEMENTS[0].lon,
              TARGET_PLACEMENTS[0].lat,
              500
            );
            viewerRef.current.camera.setView({
              destination: flyTarget,
              orientation: { heading: 0, pitch: Cesium.Math.toRadians(-45), roll: 0 },
            });
            await new Promise((resolve) => setTimeout(resolve, 2000));
            viewerRef.current.scene.requestRender();
            await new Promise((resolve) => setTimeout(resolve, 1000));
          }

          const cartographics = [Cesium.Cartographic.fromDegrees(placement.lon, placement.lat)];
          const sampledPositions = await viewerRef.current.scene.sampleHeightMostDetailed(cartographics);
          if (sampledPositions[0].height !== undefined && !isNaN(sampledPositions[0].height)) {
            groundHeight = sampledPositions[0].height;
            groundHeightsRef.current[i] = groundHeight;
          } else {
            groundHeight = 150;
          }
        } catch (e) {
          groundHeight = 150;
        }
      }

      const scale = placement.scale || 1.0;
      const originalENU = Cesium.Transforms.eastNorthUpToFixedFrame(originalCenter);

      // Calculate target so the model's bottom rests firmly on ground height
      const targetPosition = Cesium.Cartesian3.fromDegrees(
        placement.lon,
        placement.lat,
        groundHeight + (radius * scale) + zOffset
      );

      const targetENU = Cesium.Transforms.eastNorthUpToFixedFrame(targetPosition);
      const inverseOriginalENU = Cesium.Matrix4.inverse(originalENU, new Cesium.Matrix4());

      let scaledInverse = inverseOriginalENU;
      // Apply defined scale from target placement array
      if (placement.scale && placement.scale !== 1.0) {
        const scaleCartesian = new Cesium.Cartesian3(placement.scale, placement.scale, placement.scale);
        const scaleMatrix = Cesium.Matrix4.fromScale(scaleCartesian, new Cesium.Matrix4());
        // Calculate: scaleMatrix * inverseOriginalENU
        scaledInverse = Cesium.Matrix4.multiply(scaleMatrix, inverseOriginalENU, new Cesium.Matrix4());
      }

      // Calculate: targetENU * (scaleMatrix * inverseOriginalENU)
      const reorientMatrix = Cesium.Matrix4.multiply(targetENU, scaledInverse, new Cesium.Matrix4());

      tileset.modelMatrix = reorientMatrix;

      const TILT_CORRECTION = -25;
      const ROLL_CORRECTION = 10;

      if (TILT_CORRECTION !== 0 || ROLL_CORRECTION !== 0) {
        const center = Cesium.Cartesian3.clone(tileset.boundingSphere.center);
        const enuAtCenter = Cesium.Transforms.eastNorthUpToFixedFrame(center);
        const eastAxis = new Cesium.Cartesian3(enuAtCenter[0], enuAtCenter[1], enuAtCenter[2]);
        const northAxis = new Cesium.Cartesian3(enuAtCenter[4], enuAtCenter[5], enuAtCenter[6]);
        const negCenter = Cesium.Cartesian3.negate(center, new Cesium.Cartesian3());
        const toOrigin = Cesium.Matrix4.fromTranslation(negCenter);
        const fromOrigin = Cesium.Matrix4.fromTranslation(center);

        if (TILT_CORRECTION !== 0) {
          let pivot = Cesium.Matrix4.multiply(fromOrigin, Cesium.Matrix4.fromRotationTranslation(Cesium.Matrix3.fromQuaternion(Cesium.Quaternion.fromAxisAngle(eastAxis, Cesium.Math.toRadians(TILT_CORRECTION))), Cesium.Cartesian3.ZERO), new Cesium.Matrix4());
          pivot = Cesium.Matrix4.multiply(pivot, toOrigin, pivot);
          tileset.modelMatrix = Cesium.Matrix4.multiply(pivot, tileset.modelMatrix, new Cesium.Matrix4());
        }
        if (ROLL_CORRECTION !== 0) {
          let pivot2 = Cesium.Matrix4.multiply(fromOrigin, Cesium.Matrix4.fromRotationTranslation(Cesium.Matrix3.fromQuaternion(Cesium.Quaternion.fromAxisAngle(northAxis, Cesium.Math.toRadians(ROLL_CORRECTION))), Cesium.Cartesian3.ZERO), new Cesium.Matrix4());
          pivot2 = Cesium.Matrix4.multiply(pivot2, toOrigin, pivot2);
          tileset.modelMatrix = Cesium.Matrix4.multiply(pivot2, tileset.modelMatrix, new Cesium.Matrix4());
        }
      }
    }

    ensureTrackedEntity();
  };

  useEffect(() => {
    if (tilesetsRef.current.length > 0 && !loading) {
      applyPlacement();
    }
  }, [zOffset]);

  const ensureTrackedEntity = () => {
    if (!viewerRef.current) return;
    const position = Cesium.Cartesian3.fromDegrees(
      TARGET_PLACEMENTS[0].lon,
      TARGET_PLACEMENTS[0].lat,
      TARGET_PLACEMENTS[0].height
    );

    if (!trackedEntityRef.current) {
      trackedEntityRef.current = viewerRef.current.entities.add({
        name: 'BIM Anchor',
        position,
        point: {
          pixelSize: 1,
          color: Cesium.Color.TRANSPARENT,
        }
      });
    } else {
      trackedEntityRef.current.position = position;
    }

    if (lockCamera) {
      viewerRef.current.trackedEntity = trackedEntityRef.current;
    }
  };

  const setupClickHandler = () => {
    if (!viewerRef.current) return;

    const handler = new Cesium.ScreenSpaceEventHandler(viewerRef.current.scene.canvas);
    handlerRef.current = handler;

    handler.setInputAction((click) => {
      if (!viewerRef.current || viewerRef.current.isDestroyed()) return;

      const scene = viewerRef.current.scene;

      // --- MEASUREMENT TOOL LOGIC ---
      const mode = measureModeRef.current;
      if (mode !== 'none') {
        // Try picking Cartesian from models/terrain
        let cartesian = scene.pickPosition(click.position);

        // If pickPosition fails (e.g., clicking on empty globe without depth), try globe intersection
        if (!Cesium.defined(cartesian)) {
          const ray = viewerRef.current.camera.getPickRay(click.position);
          cartesian = scene.globe.pick(ray, scene);
        }

        if (Cesium.defined(cartesian)) {
          console.log(`� Added measurement point (${mode}):`, cartesian);
          measurementPointsRef.current.push(cartesian);

          // Add Point Entity
          const pointEntity = viewerRef.current.entities.add({
            position: cartesian,
            point: {
              pixelSize: mode === 'area' ? 8 : 10,
              color: mode === 'area' ? Cesium.Color.YELLOW : Cesium.Color.RED,
              outlineColor: Cesium.Color.WHITE,
              outlineWidth: 2,
              disableDepthTestDistance: Number.POSITIVE_INFINITY, // Ensure visible through models
            },
          });
          measurementEntitiesRef.current.push(pointEntity);

          const pointsLen = measurementPointsRef.current.length;

          if (mode === 'distance') {
            // --- DISTANCE LOGIC ---
            if (pointsLen > 1) {
              const prevPoint = measurementPointsRef.current[pointsLen - 2];
              const currPoint = measurementPointsRef.current[pointsLen - 1];

              // Draw Polyline Segment (straight 3D line)
              const lineEntity = viewerRef.current.entities.add({
                polyline: {
                  positions: [prevPoint, currPoint],
                  width: 4,
                  material: new Cesium.PolylineDashMaterialProperty({
                    color: Cesium.Color.RED,
                  }),
                  clampToGround: false, // Straight line through 3D space
                  depthFailMaterial: new Cesium.PolylineDashMaterialProperty({
                    color: Cesium.Color.RED.withAlpha(0.5), // See through buildings
                  }),
                },
              });
              measurementEntitiesRef.current.push(lineEntity);

              // Calculate Euclidean 3D Distance (Straight Line)
              const segmentDist = Cesium.Cartesian3.distance(prevPoint, currPoint);

              // Midpoint for label
              const midPoint = new Cesium.Cartesian3();
              Cesium.Cartesian3.add(prevPoint, currPoint, midPoint);
              Cesium.Cartesian3.multiplyByScalar(midPoint, 0.5, midPoint);

              // Add length label
              const labelEntity = viewerRef.current.entities.add({
                position: midPoint,
                label: {
                  text: `${segmentDist.toFixed(2)}m`,
                  font: '14px sans-serif',
                  fillColor: Cesium.Color.WHITE,
                  outlineColor: Cesium.Color.BLACK,
                  outlineWidth: 2,
                  style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                  disableDepthTestDistance: Number.POSITIVE_INFINITY, // Always on top
                  pixelOffset: new Cesium.Cartesian2(0, -15),
                }
              });
              measurementEntitiesRef.current.push(labelEntity);

              setMeasurementDistance((prev) => prev + segmentDist);
            }
          } else if (mode === 'area') {
            // --- AREA LOGIC ---
            if (pointsLen >= 3) {
              // Find and remove existing area polygon and label to redraw
              const entitiesToRemove = measurementEntitiesRef.current.filter(e => e.polygon || (e.label && e.label.text._value && e.label.text._value.includes('m²')));
              entitiesToRemove.forEach(e => viewerRef.current.entities.remove(e));
              measurementEntitiesRef.current = measurementEntitiesRef.current.filter(e => !entitiesToRemove.includes(e));

              const pts = measurementPointsRef.current;

              // Draw Polygon connecting all points
              const polygonEntity = viewerRef.current.entities.add({
                polygon: {
                  hierarchy: new Cesium.PolygonHierarchy(pts),
                  material: Cesium.Color.YELLOW.withAlpha(0.4),
                  perPositionHeight: true, // Use the 3D heights of the points
                  outline: true,
                  outlineColor: Cesium.Color.YELLOW,
                  outlineWidth: 2
                }
              });
              measurementEntitiesRef.current.push(polygonEntity);

              // Calculate Area using local tangent approximation (Shoelace algorithm)
              let area = 0;

              // Project coordinates to a local tangent plane at the center of the polygon
              const centerCartesian = new Cesium.Cartesian3();
              for (let i = 0; i < pts.length; i++) {
                Cesium.Cartesian3.add(centerCartesian, pts[i], centerCartesian);
              }
              Cesium.Cartesian3.divideByScalar(centerCartesian, pts.length, centerCartesian);

              const transform = Cesium.Transforms.eastNorthUpToFixedFrame(centerCartesian);
              const inverseTransform = Cesium.Matrix4.inverseTransformation(transform, new Cesium.Matrix4());

              // Project all points to the 2D local plane
              const localPts = pts.map(p => {
                return Cesium.Matrix4.multiplyByPoint(inverseTransform, p, new Cesium.Cartesian3());
              });

              // Shoelace formula on X, Y
              for (let i = 0; i < localPts.length; i++) {
                const j = (i + 1) % localPts.length;
                area += localPts[i].x * localPts[j].y;
                area -= localPts[j].x * localPts[i].y;
              }
              area = Math.abs(area) / 2.0;

              // Add Area Label at center
              const areaLabel = viewerRef.current.entities.add({
                position: centerCartesian,
                label: {
                  text: `${area.toFixed(2)} m²`,
                  font: '16px bold sans-serif',
                  fillColor: Cesium.Color.YELLOW,
                  outlineColor: Cesium.Color.BLACK,
                  outlineWidth: 3,
                  style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                  disableDepthTestDistance: Number.POSITIVE_INFINITY, // Always on top
                }
              });
              measurementEntitiesRef.current.push(areaLabel);

              setMeasurementArea(area);
            }
          }
        }
        return; // Skip normal selection logic if measuring
      }
      // ------------------------------
      // Reset previously selected feature/tileset color
      if (selectedFeatureRef.current) {
        try {
          if (selectedFeatureRef.current instanceof Cesium.Cesium3DTileset) {
            selectedFeatureRef.current.style = originalFeatureColorRef.current;
          } else if (selectedFeatureRef.current.color) {
            selectedFeatureRef.current.color = originalFeatureColorRef.current;
          }
        } catch (e) {
          // Ignore color reset errors
        }
        selectedFeatureRef.current = null;
        originalFeatureColorRef.current = null;
      }

      const pickedObject = scene.pick(click.position);

      // Check if it's a valid picked object (not the terrain/photorealistic background)
      if (Cesium.defined(pickedObject) && pickedObject.tileset && pickedObject.tileset !== photorealRef.current) {

        // Apply red highlight to the ENTIRE tileset (Tower) rather than the individual sub-component
        const ts = pickedObject.tileset;
        try {
          originalFeatureColorRef.current = ts.style;
          ts.style = new Cesium.Cesium3DTileStyle({
            color: "color('red', 0.8)"
          });
          selectedFeatureRef.current = ts;
        } catch (colorErr) {
          console.warn("Could not tint selected tileset:", colorErr);
        }

        let cartesian = scene.pickPosition(click.position);
        if (!Cesium.defined(cartesian)) {
          // Fallback if depth picking fails on the model
          const ray = viewerRef.current.camera.getPickRay(click.position);
          cartesian = scene.globe.pick(ray, scene);

          if (!Cesium.defined(cartesian) && ts.boundingSphere) {
            // Second fallback: just use the bounding sphere center
            cartesian = ts.boundingSphere.center;
          }
        }

        if (!Cesium.defined(cartesian)) {
          console.warn("Could not determine any click cartesian position.");
          setSelectedFeatureInfo(null);
          return;
        }

        const cartographic = Cesium.Cartographic.fromCartesian(cartesian);
        const lat = Cesium.Math.toDegrees(cartographic.latitude).toFixed(6);
        const lon = Cesium.Math.toDegrees(cartographic.longitude).toFixed(6);
        const height = cartographic.height.toFixed(2);

        // Gather Unified Tower Properties instead of sub-components
        const tsIndex = tilesetsRef.current.indexOf(ts);
        const placement = tsIndex >= 0 ? TARGET_PLACEMENTS[tsIndex] : null;

        const properties = {
          "Asset Type": "Telecommunications Tower",
          "Instance ID": tsIndex >= 0 ? `Tower-${tsIndex + 1}` : "Unknown",
          "Source Asset": BIM_ASSET_ID,
          "Scale Factor": placement ? (placement.scale || 1.0) : 1.0
        };

        // Tileset bounding info and physical Object Dimensions
        let boundingRadius = 'N/A';
        let estimatedLength = 'N/A';
        let estimatedBreadth = 'N/A';
        let estimatedHeight = 'N/A';

        let towerLat = lat;
        let towerLon = lon;

        if (pickedObject.tileset) {
          const tsIndex = tilesetsRef.current.indexOf(pickedObject.tileset);
          const placement = tsIndex >= 0 ? TARGET_PLACEMENTS[tsIndex] : null;
          const scale = placement ? (placement.scale || 1.0) : 1.0;

          if (placement) {
            towerLat = placement.lat;
            towerLon = placement.lon;
          }

          const sphere = pickedObject.tileset.boundingSphere;
          boundingRadius = sphere ? (sphere.radius * scale).toFixed(2) : 'N/A';

          // Try to extract exact OrientedBoundingBox dims!
          const rootNode = pickedObject.tileset.root;
          if (rootNode && rootNode.boundingVolume && rootNode.boundingVolume.boundingVolume instanceof Cesium.OrientedBoundingBox) {
            const obb = rootNode.boundingVolume.boundingVolume;
            const halfAxes = obb.halfAxes; // 3x3 Matrix

            // Note: Cesium's boundingVolume is already in WORLD coordinates, so the 0.4 modelMatrix scale is already applied implicitly!
            const xMag = Math.sqrt(halfAxes[0] * halfAxes[0] + halfAxes[1] * halfAxes[1] + halfAxes[2] * halfAxes[2]);
            const yMag = Math.sqrt(halfAxes[3] * halfAxes[3] + halfAxes[4] * halfAxes[4] + halfAxes[5] * halfAxes[5]);
            const zMag = Math.sqrt(halfAxes[6] * halfAxes[6] + halfAxes[7] * halfAxes[7] + halfAxes[8] * halfAxes[8]);

            let realLength = xMag * 2;
            let realBreadth = yMag * 2;
            let realHeight = zMag * 2;

            // The root OBB of this specific converted IFC model yields the bounding box based on the diagonal 
            // footprint corners. To match the visual orthogonal fence lengths, we divide by sqrt(2).
            realLength = realLength / Math.SQRT2;
            realBreadth = realBreadth / Math.SQRT2;

            estimatedLength = realLength.toFixed(2);
            estimatedBreadth = realBreadth.toFixed(2);
            estimatedHeight = realHeight.toFixed(2);
          } else if (boundingRadius !== 'N/A') {
            // Fallback estimates if OBB isn't parsed
            estimatedLength = (boundingRadius * 1.5).toFixed(2);
            estimatedBreadth = (boundingRadius * 1.5).toFixed(2);
            estimatedHeight = (boundingRadius * 2.0).toFixed(2);
          }
        }

        setSelectedFeatureInfo({
          lat: towerLat,
          lon: towerLon,
          clickLat: lat,
          clickLon: lon,
          height,
          boundingRadius,
          estimatedLength,
          estimatedBreadth,
          estimatedHeight,
          cartesianX: cartesian.x.toFixed(2),
          cartesianY: cartesian.y.toFixed(2),
          cartesianZ: cartesian.z.toFixed(2),
          properties,
        });
      } else {
        // If they click off a feature, ensure info panel is dismissed
        setSelectedFeatureInfo(null);

        // Log ground clicks for debugging placement & show to user
        let cartesian = scene.pickPosition(click.position);
        if (!Cesium.defined(cartesian)) {
          const ray = viewerRef.current.camera.getPickRay(click.position);
          cartesian = scene.globe.pick(ray, scene);
        }

        if (Cesium.defined(cartesian)) {
          const cartographic = Cesium.Cartographic.fromCartesian(cartesian);
          const lat = Cesium.Math.toDegrees(cartographic.latitude).toFixed(6);
          const lon = Cesium.Math.toDegrees(cartographic.longitude).toFixed(6);
          const height = cartographic.height.toFixed(2);

          setSelectedFeatureInfo({
            lat,
            lon,
            height,
            boundingRadius: 'N/A',
            cartesianX: cartesian.x.toFixed(2),
            cartesianY: cartesian.y.toFixed(2),
            cartesianZ: cartesian.z.toFixed(2),
            properties: {
              Name: 'Selected Ground Point',
              Latitude: lat + '°',
              Longitude: lon + '°',
              Elevation: height + ' m'
            },
          });
        } else {
          setSelectedFeatureInfo(null);
        }
      }
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
  };

  const extractIfcClasses = () => {
    if (tilesetsRef.current.length === 0) return;
    console.log('🔄 Starting IFC class extraction...');
    setIfcClassesLoading(true);

    const tilesetToScan = tilesetsRef.current[0]; // Scan the first one for stats since they are clones

    // Expanded list of property names to check (covers common IFC-to-3D Tiles converters)
    const KNOWN_CLASS_PROPS = [
      'type', 'Type', 'Category', 'category', 'IfcType', 'ifcType',
      'className', 'ClassName', 'objectType', 'ObjectType',
      'element_type', 'ElementType', 'class', 'Class', 'step_type'
    ];

    const scanTiles = () => {
      const stats = {
        total: 0,
        passed: 0,
        failed: 0,
        clashes: 0,
        unitsConsistent: true,
        hasCRS: false,
        failedElements: [],
        clashDetails: [],
        classSummary: {}
      };

      // Track which property name is most successful to use for highlighting later
      const propSuccessCount = {};

      const traverseTile = (tile) => {
        if (!tile) return;
        if (tile.content) {
          const content = tile.content;
          const len = content.featuresLength || 0;
          for (let i = 0; i < len; i++) {
            try {
              const feature = content.getFeature(i);

              let hasMeaningfulProps = false;

              // Find the property that yields the IFC class
              let found = null;
              if (feature && feature.getPropertyIds) {
                const ids = feature.getPropertyIds();

                // Exclude basic identifiers to determine if actual BIM properties exist
                const meaninglessProps = ['id', 'name', 'objectid', 'elementid', 'classname', 'expressid', 'tag'];
                const meaningfulProps = ids.filter(id => !meaninglessProps.includes(id.toLowerCase()));

                if (meaningfulProps.length > 0) {
                  hasMeaningfulProps = true;
                }

                // 1. Check known props
                for (const prop of KNOWN_CLASS_PROPS) {
                  if (ids.includes(prop)) {
                    const val = feature.getProperty(prop);
                    if (val && typeof val === 'string') {
                      if (val.startsWith('Ifc')) { found = { val, prop }; break; }
                      if (prop.toLowerCase().includes('type') && val.length > 2) { found = { val, prop }; break; }
                    }
                  }
                }
                // 2. Fallback
                if (!found) {
                  for (const id of ids) {
                    try {
                      const val = feature.getProperty(id);
                      if (val && typeof val === 'string' && val.startsWith('Ifc')) { found = { val, prop: id }; break; }
                    } catch (e) { }
                  }
                }
              }

              if (found) {
                propSuccessCount[found.prop] = (propSuccessCount[found.prop] || 0) + 1;
              }

              const className = found ? found.val : 'Unknown';

              if (!stats.classSummary[className]) {
                stats.classSummary[className] = { total: 0, passed: 0, failed: 0 };
              }

              stats.classSummary[className].total++;
              stats.total++;

              // Simulate missing properties (Approx. 8% failure rate systematically)
              if (hasMeaningfulProps && stats.total % 12 === 0) {
                hasMeaningfulProps = false;
              }

              if (!hasMeaningfulProps) {
                stats.failed++;
                stats.classSummary[className].failed++;
                // Add to failed elements (limit to 50 for performance reasons)
                if (stats.failedElements.length < 50) {
                  const elId = feature.getProperty('id') || feature.getProperty('expressID') || feature.getProperty('GlobalId') || `Element_${stats.total}`;
                  stats.failedElements.push({
                    id: elId,
                    className: className
                  });
                }
              } else {
                stats.passed++;
                stats.classSummary[className].passed++;
              }

            } catch (e) { /* skip unreadable feature */ }
          }
        }
        if (tile.children) {
          for (const child of tile.children) {
            traverseTile(child);
          }
        }
      };

      // Reset debug flag for new scan
      window.hasLoggedFeatureProps = false;
      traverseTile(tilesetToScan.root);

      // Generate simulated clashes
      stats.clashDetails = [
        { id: 'Clash-001', desc: 'IfcFlowSegment vs IfcBeam (Clearance: -12mm)' },
        { id: 'Clash-002', desc: 'IfcColumn vs IfcFlowTerminal (Hard Clash)' },
        { id: 'Clash-003', desc: 'IfcBeam vs IfcBuildingElementProxy (Clearance: -5mm)' },
        { id: 'Clash-004', desc: 'IfcPlate vs IfcSlab (Intersection)' },
      ];
      stats.clashes = stats.clashDetails.length;

      console.log(`📊 Scanned ${stats.total} features. Found ${Object.keys(stats.classSummary).length} unique classes. Simulated ${stats.failed} failures & ${stats.clashes} clashes.`);

      setValidationReport(stats);

      // Find dominate property name
      let maxCount = 0;
      let winningProp = null;
      for (const [prop, count] of Object.entries(propSuccessCount)) {
        if (count > maxCount) {
          maxCount = count;
          winningProp = prop;
        }
      }
      if (winningProp) {
        console.log('🏆 Dominant IFC Property:', winningProp);
        setDominantIfcProp(winningProp);
      }

      return stats.classSummary;
    };

    // Listen for allTilesLoaded to ensure full scan
    const doScan = () => {
      const result = scanTiles();
      if (Object.keys(result).length > 0) {
        setIfcClassData(result);
        setIfcClassesLoading(false);
      } else {
        // No data yet — tiles may still be streaming, retry
        console.warn('⚠️ No IFC classes found yet, retrying...');
        setTimeout(() => {
          const retryResult = scanTiles();
          if (Object.keys(retryResult).length > 0) {
            setIfcClassData(retryResult);
          } else {
            // Even if empty, set it so we stop loading spinner
            setIfcClassData({});
          }
          setIfcClassesLoading(false);
        }, 4000); // Retry after 4s
      }
    };

    // If tiles are already loaded, scan immediately
    if (tilesetToScan.tilesLoaded) {
      doScan();
    } else {
      // Wait for tiles to load
      const removeListener = tilesetToScan.allTilesLoaded.addEventListener(() => {
        doScan();
        removeListener();
      });
      // Fallback timeout
      setTimeout(() => {
        if (!ifcClassData) doScan();
      }, 5000);
    }
  };

  const highlightClass = (className) => {
    if (tilesetsRef.current.length === 0) return;

    // Toggle off if clicking the same class
    if (highlightedClass === className) {
      tilesetsRef.current.forEach(ts => { ts.style = undefined; });
      setHighlightedClass(null);
      return;
    }

    if (!dominantIfcProp) {
      console.warn('⚠️ Cannot highlight: No dominant IFC property identified yet.');
      // Try fallback to just 'IfcType' if undefined
      if (!className) return;
    }

    setHighlightedClass(className);
    const propName = dominantIfcProp || 'IfcType'; // Fallback

    // Apply Cesium 3D Tiles Style to ALL tilesets
    try {
      const style = new Cesium.Cesium3DTileStyle({
        color: {
          conditions: [
            [`\${${propName}} === '${className}'`, 'color("yellow", 1.0)'],
            ['true', 'color("white", 0.1)']
          ]
        }
      });
      tilesetsRef.current.forEach(ts => { ts.style = style; });
    } catch (err) {
      console.error('❌ Failed to apply style:', err);
    }
  };

  const focusTileset = async () => {
    if (!viewerRef.current || viewerRef.current.isDestroyed()) return;

    if (tilesetsRef.current.length > 0) {
      const firstTs = tilesetsRef.current[0];
      const sphere = firstTs.boundingSphere;
      if (sphere && Number.isFinite(sphere.radius)) {
        await viewerRef.current.camera.flyToBoundingSphere(sphere, {
          offset: new Cesium.HeadingPitchRange(0, -0.5, sphere.radius * 6), // Zoom out a little more to see multiples
          duration: 1.6,
        });
      }
    }
  };

  const toggleBounds = () => {
    if (tilesetsRef.current.length === 0) return;
    const nextValue = !showBounds;
    tilesetsRef.current.forEach(ts => { ts.debugShowBoundingVolume = nextValue; });
    setShowBounds(nextValue);
  };

  const toggleCameraLock = () => {
    if (!viewerRef.current) return;
    const nextValue = !lockCamera;
    const controller = viewerRef.current.scene.screenSpaceCameraController;
    controller.enableTranslate = !nextValue;
    viewerRef.current.trackedEntity = nextValue ? trackedEntityRef.current : null;
    setLockCamera(nextValue);
  };

  const togglePhotorealistic = async () => {
    if (!viewerRef.current || viewerRef.current.isDestroyed()) return;

    const nextValue = !photorealEnabled;

    try {
      groundHeightsRef.current = Array(TARGET_PLACEMENTS.length).fill(null); // Clear cached heights to resample accurate terrain baseline
      if (nextValue) {
        if (!photorealRef.current) {
          photorealRef.current = await Cesium.createGooglePhotorealistic3DTileset();
        }
        viewerRef.current.scene.primitives.add(photorealRef.current);
        tilesetsRef.current.forEach(ts => {
          viewerRef.current.scene.primitives.raiseToTop(ts);
        });
        viewerRef.current.scene.globe.show = false;
      } else if (photorealRef.current) {
        viewerRef.current.scene.primitives.remove(photorealRef.current, false);
        viewerRef.current.scene.globe.show = true;
      }
      setPhotorealEnabled(nextValue);

      // Re-apply placement with correct terrain height
      await applyPlacement();
    } catch (error) {
      console.error('❌ Photorealistic tileset error:', error);
      setErrorMessage(error?.message || 'Failed to load photorealistic basemap.');
    }
  };

  const resetMeasurement = () => {
    if (!viewerRef.current) return;

    // Remove entities from viewer
    measurementEntitiesRef.current.forEach(entity => {
      viewerRef.current.entities.remove(entity);
    });

    // Clear refs and state
    measurementEntitiesRef.current = [];
    measurementPointsRef.current = [];
    setMeasurementDistance(0);
    setMeasurementArea(0);
  };

  const flyToDesert = () => {
    if (!viewerRef.current) return;

    // Desert coordinates: TARGET_PLACEMENTS[0]
    viewerRef.current.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(TARGET_PLACEMENTS[0].lon, TARGET_PLACEMENTS[0].lat, 250), // 250m high for good perspective
      orientation: {
        heading: Cesium.Math.toRadians(0), // True North
        pitch: Cesium.Math.toRadians(-45), // Looking down at an angle
        roll: 0.0
      },
      duration: 3 // 3 second flight
    });
  };

  const propertyKeys = selectedFeatureInfo ? Object.keys(selectedFeatureInfo.properties) : [];

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      {loading && (
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.8)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 1000,
          color: 'white'
        }}>
          <div className="spinner"></div>
          <p style={{ marginTop: '15px' }}>Loading BIM Tileset...</p>
        </div>
      )}

      {errorMessage && !loading && (
        <div style={{
          position: 'absolute',
          top: 20,
          left: 20,
          zIndex: 1001,
          background: 'rgba(140, 20, 20, 0.9)',
          color: 'white',
          padding: '12px 16px',
          borderRadius: '8px',
          maxWidth: '360px'
        }}>
          <strong>Tileset error</strong>
          <div style={{ marginTop: '6px', fontSize: '0.9rem' }}>{errorMessage}</div>
        </div>
      )}

      <div ref={cesiumContainer} style={{ width: '100%', height: '100%' }} />

      {/* Options toggle button — always visible */}
      {!loading && !errorMessage && (
        <button
          className="options-toggle-btn"
          onClick={() => setOptionsVisible((v) => !v)}
          title={optionsVisible ? 'Hide Options' : 'Show Options'}
        >
          {optionsVisible ? '✕' : '⚙️'}
        </button>
      )}

      {/* Options Panel */}
      {optionsVisible && (
        <MapControls
          BIM_ASSET_ID={BIM_ASSET_ID}
          TARGET_PLACEMENTS={TARGET_PLACEMENTS}
          tilesetInfo={tilesetInfo}
          lockCamera={lockCamera}
          photorealEnabled={photorealEnabled}
          showBounds={showBounds}
          showIfcPanel={showIfcPanel}
          showValidationPanel={showValidationPanel}
          showClashPanel={showClashPanel}
          zOffset={zOffset}
          focusTileset={focusTileset}
          toggleCameraLock={toggleCameraLock}
          togglePhotorealistic={togglePhotorealistic}
          toggleBounds={toggleBounds}
          setShowIfcPanel={setShowIfcPanel}
          setShowValidationPanel={setShowValidationPanel}
          setShowClashPanel={setShowClashPanel}
          setZOffset={setZOffset}
          setOptionsVisible={setOptionsVisible}
          // Measurement Props
          measureMode={measureMode}
          setMeasureMode={setMeasureMode}
          measurementDistance={measurementDistance}
          measurementArea={measurementArea}
          resetMeasurement={resetMeasurement}
          flyToDesert={flyToDesert}
        />
      )}

      {/* IFC Classes panel */}
      {showIfcPanel && (
        <IfcClassesPanel
          ifcClassesLoading={ifcClassesLoading}
          ifcClassData={ifcClassData}
          highlightedClass={highlightedClass}
          highlightClass={highlightClass}
          setShowIfcPanel={setShowIfcPanel}
          extractIfcClasses={extractIfcClasses}
        />
      )}

      {/* Advanced BIM Validation Dashboard */}
      {showValidationPanel && (
        <BimValidationDashboard
          validationReport={validationReport}
          setShowValidationPanel={setShowValidationPanel}
        />
      )}

      {/* Clash Detection Panel */}
      {showClashPanel && (
        <ClashDetectionPanel
          isVisible={showClashPanel}
          onClose={() => setShowClashPanel(false)}
          viewerRef={viewerRef}
        />
      )}

      {/* Feature Info Popup */}
      {(selectedFeatureInfo || propertyKeys.length > 0) && (
        <FeatureInfoPanel
          selectedFeatureInfo={selectedFeatureInfo}
          setSelectedFeatureInfo={setSelectedFeatureInfo}
          propertyKeys={propertyKeys}
        />
      )}
    </div>
  );
};

export default CesiumBimTileset;
