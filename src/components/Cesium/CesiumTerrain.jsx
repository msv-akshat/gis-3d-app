import React, { useEffect, useRef, useState } from 'react';
import * as Cesium from 'cesium';
import 'cesium/Build/Cesium/Widgets/widgets.css';

// Set token
const CESIUM_TOKEN = import.meta.env.VITE_CESIUM_ION_TOKEN;
if (CESIUM_TOKEN) {
  Cesium.Ion.defaultAccessToken = CESIUM_TOKEN;
}

const CesiumTerrain = () => {
  const cesiumContainer = useRef(null);
  const viewerRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [currentLocation, setCurrentLocation] = useState('Grand Canyon');

  const locations = [
    { name: '🏔️ Grand Canyon', lon: -112.1401, lat: 36.0544, height: 50000, pitch: -30 },
    { name: '🗻 Mt. Everest', lon: 86.925, lat: 27.988, height: 50000, pitch: -45 },
    { name: '🌋 Mt. Fuji', lon: 138.7274, lat: 35.3606, height: 30000, pitch: -30 },
    { name: '🏔️ Alps', lon: 7.6586, lat: 45.9763, height: 50000, pitch: -35 },
    { name: '🇮🇳 Himalayas', lon: 78.9629, lat: 30.0869, height: 100000, pitch: -40 },
  ];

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
  }, []);

  const createBaseImagery = async () => {
    if (CESIUM_TOKEN) {
      try {
        return await Cesium.createWorldImageryAsync({
          style: Cesium.IonWorldImageryStyle.AERIAL_WITH_LABELS
        });
      } catch (error) {
        console.warn('⚠️ Ion imagery failed, falling back to OSM:', error);
      }
    }

    return new Cesium.OpenStreetMapImageryProvider({
      url: 'https://tile.openstreetmap.org/'
    });
  };

  const initCesium = async () => {
    try {
      console.log('🚀 Initializing Cesium with Terrain...');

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
        useBrowserRecommendedResolution: true,
        resolutionScale: 1,
      });

      // Force a known-good base layer and render loop
      viewerRef.current.imageryLayers.removeAll();
      viewerRef.current.imageryLayers.addImageryProvider(baseImagery);
      viewerRef.current.scene.requestRenderMode = false;
      viewerRef.current.scene.requestRender();
      viewerRef.current.scene.globe.show = true;
      viewerRef.current.scene.postProcessStages.fxaa.enabled = true;

      // Disable credits
      viewerRef.current.cesiumWidget.creditContainer.style.display = 'none';

      // Debug helper (inspect in DevTools)
      window.__cesiumViewer = viewerRef.current;
      console.log('🧭 Imagery layers:', viewerRef.current.imageryLayers.length);

      // Try to add terrain
      try {
        const terrainProvider = await Cesium.createWorldTerrainAsync({
          requestWaterMask: true,
          requestVertexNormals: true
        });
        viewerRef.current.terrainProvider = terrainProvider;
        console.log('✅ World terrain loaded!');
      } catch (terrainError) {
        console.warn('⚠️ Could not load terrain:', terrainError.message);
      }

      // Enable lighting
      viewerRef.current.scene.globe.enableLighting = true;

      // Add location markers
      locations.forEach((location) => {
        viewerRef.current.entities.add({
          name: location.name,
          position: Cesium.Cartesian3.fromDegrees(location.lon, location.lat, 5000),
          point: {
            pixelSize: 10,
            color: Cesium.Color.YELLOW,
            outlineColor: Cesium.Color.BLACK,
            outlineWidth: 2,
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
          },
          label: {
            text: location.name,
            font: '14px sans-serif',
            fillColor: Cesium.Color.WHITE,
            outlineColor: Cesium.Color.BLACK,
            outlineWidth: 2,
            style: Cesium.LabelStyle.FILL_AND_OUTLINE,
            verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
            pixelOffset: new Cesium.Cartesian2(0, -15),
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
          }
        });
      });

      // Set initial view - Grand Canyon
      viewerRef.current.camera.setView({
        destination: Cesium.Cartesian3.fromDegrees(-112.1401, 36.0544, 50000),
        orientation: {
          heading: 0,
          pitch: Cesium.Math.toRadians(-30),
          roll: 0
        }
      });

      setLoading(false);
      console.log('✅ Cesium Terrain viewer created!');

    } catch (error) {
      console.error('❌ Error initializing Cesium:', error);
      setLoading(false);
    }
  };

  // Fly to location
  const flyToLocation = (location) => {
    setCurrentLocation(location.name);
    if (viewerRef.current && !viewerRef.current.isDestroyed()) {
      viewerRef.current.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(
          location.lon,
          location.lat,
          location.height
        ),
        orientation: {
          heading: 0,
          pitch: Cesium.Math.toRadians(location.pitch),
          roll: 0
        },
        duration: 3
      });
    }
  };

  // Set terrain exaggeration
  const setExaggeration = (value) => {
    if (viewerRef.current && !viewerRef.current.isDestroyed()) {
      viewerRef.current.scene.verticalExaggeration = value;
    }
  };

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      {/* Loading */}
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
          <p style={{ marginTop: '15px' }}>Loading Cesium Terrain...</p>
        </div>
      )}

      {/* Cesium Container */}
      <div ref={cesiumContainer} style={{ width: '100%', height: '100%' }} />

      {/* Controls */}
      {!loading && (
        <div className="map-controls">
          <h3>🗻 Cesium Terrain</h3>
          
          <p style={{ fontSize: '0.8rem', color: '#4da8da', marginBottom: '10px' }}>
            Current: {currentLocation}
          </p>

          {/* Locations */}
          <p style={{ fontSize: '0.85rem', marginBottom: '8px', fontWeight: 'bold' }}>
            Fly To:
          </p>
          {locations.map((loc, idx) => (
            <button
              key={idx}
              onClick={() => flyToLocation(loc)}
              style={{
                background: currentLocation === loc.name ? '#4da8da' : '#0f3460'
              }}
            >
              {loc.name}
            </button>
          ))}

          {/* Exaggeration */}
          <p style={{ fontSize: '0.85rem', marginTop: '15px', marginBottom: '8px', fontWeight: 'bold' }}>
            Terrain Scale:
          </p>
          <div style={{ display: 'flex', gap: '5px' }}>
            <button onClick={() => setExaggeration(1)} style={{ flex: 1 }}>1x</button>
            <button onClick={() => setExaggeration(2)} style={{ flex: 1 }}>2x</button>
            <button onClick={() => setExaggeration(3)} style={{ flex: 1 }}>3x</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CesiumTerrain;