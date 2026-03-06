import React, { useEffect, useRef, useState } from 'react';
import Map from '@arcgis/core/Map';
import SceneView from '@arcgis/core/views/SceneView';
import ElevationLayer from '@arcgis/core/layers/ElevationLayer';
import esriConfig from '@arcgis/core/config';
import '@arcgis/core/assets/esri/themes/dark/main.css';

esriConfig.apiKey = import.meta.env.VITE_ARCGIS_API_KEY;

const TerrainView = () => {
  const mapDiv = useRef(null);
  const viewRef = useRef(null);
  const [exaggeration, setExaggeration] = useState(1);

  useEffect(() => {
    if (mapDiv.current && !viewRef.current) {
      const elevationLayer = new ElevationLayer({
        url: 'https://elevation3d.arcgis.com/arcgis/rest/services/WorldElevation3D/Terrain3D/ImageServer'
      });

      const map = new Map({
        basemap: 'satellite',
        ground: {
          layers: [elevationLayer],
          surfaceColor: '#004C73'
        }
      });

      viewRef.current = new SceneView({
        container: mapDiv.current,
        map: map,
        camera: {
          position: {
            longitude: 86.925,
            latitude: 27.5,
            z: 30000
          },
          tilt: 80,
          heading: 0
        },
        environment: {
          atmosphere: {
            quality: 'high'
          },
          lighting: {
            directShadowsEnabled: true
          }
        }
      });

      viewRef.current.when(() => {
        console.log('✅ Terrain view loaded!');
      });
    }

    return () => {
      if (viewRef.current) {
        viewRef.current.destroy();
        viewRef.current = null;
      }
    };
  }, []);

  // Update terrain exaggeration
  const updateExaggeration = (value) => {
    setExaggeration(value);
    if (viewRef.current) {
      viewRef.current.map.ground.surfaceColor = '#004C73';
      // Note: Exaggeration requires additional setup
    }
  };

  // Famous mountain locations
  const mountains = [
    { name: '🏔️ Everest', lon: 86.925, lat: 27.988, z: 15000 },
    { name: '🗻 K2', lon: 76.5133, lat: 35.8808, z: 12000 },
    { name: '⛰️ Matterhorn', lon: 7.6586, lat: 45.9763, z: 8000 },
    { name: '🌋 Fuji', lon: 138.7274, lat: 35.3606, z: 10000 },
    { name: '🏔️ Denali', lon: -151.0074, lat: 63.0695, z: 15000 },
  ];

  const flyToMountain = (mountain) => {
    viewRef.current?.goTo({
      position: { 
        longitude: mountain.lon, 
        latitude: mountain.lat, 
        z: mountain.z 
      },
      tilt: 80,
      heading: 0
    }, { duration: 3000 });
  };

  return (
    <>
      <div ref={mapDiv} style={{ width: '100%', height: '100%' }} />
      
      <div className="map-controls">
        <h3>⛰️ Terrain Explorer</h3>
        
        <h4 style={{ marginTop: '15px', fontSize: '0.85rem' }}>
          Famous Mountains:
        </h4>
        
        {mountains.map((mountain, idx) => (
          <button 
            key={idx} 
            onClick={() => flyToMountain(mountain)}
          >
            {mountain.name}
          </button>
        ))}
        
        <div style={{ marginTop: '15px' }}>
          <label style={{ fontSize: '0.8rem' }}>
            Exaggeration: {exaggeration}x
          </label>
          <input
            type="range"
            min="1"
            max="5"
            step="0.5"
            value={exaggeration}
            onChange={(e) => updateExaggeration(parseFloat(e.target.value))}
            style={{ width: '100%', marginTop: '5px' }}
          />
        </div>
      </div>
    </>
  );
};

export default TerrainView;