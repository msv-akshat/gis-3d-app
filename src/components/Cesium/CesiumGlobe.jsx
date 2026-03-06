import React, { useEffect, useRef, useState } from 'react';
import * as Cesium from 'cesium';
import 'cesium/Build/Cesium/Widgets/widgets.css';

// Set token
const CESIUM_TOKEN = import.meta.env.VITE_CESIUM_ION_TOKEN;
if (CESIUM_TOKEN) {
  Cesium.Ion.defaultAccessToken = CESIUM_TOKEN;
}

const CesiumGlobe = () => {
  const cesiumContainer = useRef(null);
  const viewerRef = useRef(null);
  const [selectedCity, setSelectedCity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mapStyle, setMapStyle] = useState('osm');

  const cities = [
    { name: 'New Delhi', lon: 77.2090, lat: 28.6139, country: 'India' },
    { name: 'Mumbai', lon: 72.8777, lat: 19.076, country: 'India' },
    { name: 'Bangalore', lon: 77.5946, lat: 12.9716, country: 'India' },
    { name: 'New York', lon: -74.0060, lat: 40.7128, country: 'USA' },
    { name: 'London', lon: -0.1276, lat: 51.5074, country: 'UK' },
    { name: 'Tokyo', lon: 139.6917, lat: 35.6895, country: 'Japan' },
  ];

  useEffect(() => {
    // Prevent double initialization in React Strict Mode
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
      console.log('🚀 Initializing Cesium...');

      const baseImagery = await createBaseImagery();

      if (cesiumContainer.current) {
        cesiumContainer.current.innerHTML = '';
      }

      // Create viewer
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
        // Performance settings
        requestRenderMode: false,
        maximumRenderTimeChange: Infinity,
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

      // Add city markers
      cities.forEach((city) => {
        viewerRef.current.entities.add({
          name: city.name,
          position: Cesium.Cartesian3.fromDegrees(city.lon, city.lat),
          point: {
            pixelSize: 12,
            color: Cesium.Color.RED,
            outlineColor: Cesium.Color.WHITE,
            outlineWidth: 2,
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
          },
          label: {
            text: city.name,
            font: '14px sans-serif',
            fillColor: Cesium.Color.WHITE,
            outlineColor: Cesium.Color.BLACK,
            outlineWidth: 2,
            style: Cesium.LabelStyle.FILL_AND_OUTLINE,
            verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
            pixelOffset: new Cesium.Cartesian2(0, -15),
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
          },
        });
      });

      // Set initial view - India
      viewerRef.current.camera.setView({
        destination: Cesium.Cartesian3.fromDegrees(78.9629, 20.5937, 5000000)
      });

      setLoading(false);
      console.log('✅ Cesium viewer created successfully!');

    } catch (error) {
      console.error('❌ Cesium initialization error:', error);
      setLoading(false);
    }
  };

  // Fly to city
  const flyToCity = (city) => {
    setSelectedCity(city);
    if (viewerRef.current && !viewerRef.current.isDestroyed()) {
      viewerRef.current.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(city.lon, city.lat, 500000),
        duration: 2
      });
    }
  };

  // Change map style
  const changeMapStyle = (style) => {
    if (!viewerRef.current || viewerRef.current.isDestroyed()) return;

    const layers = viewerRef.current.imageryLayers;
    layers.removeAll();

    let provider;
    
    try {
      switch (style) {
        case 'osm':
          provider = new Cesium.OpenStreetMapImageryProvider({
            url: 'https://tile.openstreetmap.org/'
          });
          break;

        case 'osm-topo':
          provider = new Cesium.OpenStreetMapImageryProvider({
            url: 'https://a.tile.opentopomap.org/'
          });
          break;

        case 'dark':
          provider = new Cesium.UrlTemplateImageryProvider({
            url: 'https://cartodb-basemaps-a.global.ssl.fastly.net/dark_all/{z}/{x}/{y}.png',
            credit: 'CartoDB'
          });
          break;

        case 'light':
          provider = new Cesium.UrlTemplateImageryProvider({
            url: 'https://cartodb-basemaps-a.global.ssl.fastly.net/light_all/{z}/{x}/{y}.png',
            credit: 'CartoDB'
          });
          break;

        case 'stamen':
          provider = new Cesium.UrlTemplateImageryProvider({
            url: 'https://stamen-tiles.a.ssl.fastly.net/terrain/{z}/{x}/{y}.jpg',
            credit: 'Stamen'
          });
          break;

        default:
          provider = new Cesium.OpenStreetMapImageryProvider({
            url: 'https://tile.openstreetmap.org/'
          });
      }

      layers.addImageryProvider(provider);
      setMapStyle(style);
      console.log('🗺️ Map style changed to:', style);

    } catch (error) {
      console.error('Error changing map style:', error);
    }
  };

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      {/* Loading Overlay */}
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
          <p style={{ marginTop: '15px' }}>Loading Cesium Globe...</p>
        </div>
      )}

      {/* Cesium Container */}
      <div ref={cesiumContainer} style={{ width: '100%', height: '100%' }} />

      {/* Control Panel */}
      {!loading && (
        <div className="map-controls">
          <h3>🌐 Cesium Globe</h3>

          {/* Map Styles */}
          <div style={{ marginBottom: '15px', paddingBottom: '10px', borderBottom: '1px solid #333' }}>
            <p style={{ fontSize: '0.85rem', marginBottom: '8px', fontWeight: 'bold' }}>
              Map Styles:
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
              <button 
                onClick={() => changeMapStyle('osm')}
                style={{ 
                  background: mapStyle === 'osm' ? '#4da8da' : '#0f3460',
                  flex: '1 1 45%'
                }}
              >
                🗺️ OSM
              </button>
              <button 
                onClick={() => changeMapStyle('dark')}
                style={{ 
                  background: mapStyle === 'dark' ? '#4da8da' : '#0f3460',
                  flex: '1 1 45%'
                }}
              >
                🌙 Dark
              </button>
              <button 
                onClick={() => changeMapStyle('light')}
                style={{ 
                  background: mapStyle === 'light' ? '#4da8da' : '#0f3460',
                  flex: '1 1 45%'
                }}
              >
                ☀️ Light
              </button>
              <button 
                onClick={() => changeMapStyle('stamen')}
                style={{ 
                  background: mapStyle === 'stamen' ? '#4da8da' : '#0f3460',
                  flex: '1 1 45%'
                }}
              >
                🏔️ Terrain
              </button>
            </div>
          </div>

          {/* Cities */}
          <p style={{ fontSize: '0.85rem', marginBottom: '8px', fontWeight: 'bold' }}>
            Fly to Cities:
          </p>
          {cities.map((city, idx) => (
            <button
              key={idx}
              onClick={() => flyToCity(city)}
              style={{
                background: selectedCity?.name === city.name ? '#4da8da' : '#0f3460',
              }}
            >
              📍 {city.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default CesiumGlobe;