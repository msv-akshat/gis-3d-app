import React, { useEffect, useRef, useState } from 'react';
import Map from '@arcgis/core/Map';
import SceneView from '@arcgis/core/views/SceneView';
import Graphic from '@arcgis/core/Graphic';
import Point from '@arcgis/core/geometry/Point';
import esriConfig from '@arcgis/core/config';
import '@arcgis/core/assets/esri/themes/dark/main.css';

esriConfig.apiKey = import.meta.env.VITE_ARCGIS_API_KEY;

const SceneView3D = () => {
  const mapDiv = useRef(null);
  const viewRef = useRef(null);
  const [coordinates, setCoordinates] = useState({ lat: 0, lng: 0, zoom: 0 });

  useEffect(() => {
    if (mapDiv.current && !viewRef.current) {
      const map = new Map({
        basemap: 'hybrid',
        ground: 'world-elevation'
      });

      viewRef.current = new SceneView({
        container: mapDiv.current,
        map: map,
        camera: {
          position: {
            longitude: 86.925,    // Mount Everest
            latitude: 27.988,
            z: 15000
          },
          tilt: 75,
          heading: 45
        },
        environment: {
          lighting: {
            directShadowsEnabled: true,
            date: new Date()
          },
          atmosphere: {
            quality: 'high'
          }
        }
      });

      // Add marker at Everest peak
      viewRef.current.when(() => {
        const point = new Point({
          longitude: 86.925,
          latitude: 27.988,
          z: 8848
        });

        const markerSymbol = {
          type: 'point-3d',
          symbolLayers: [{
            type: 'icon',
            size: 20,
            resource: { primitive: 'circle' },
            material: { color: [255, 0, 0] }
          }]
        };

        const graphic = new Graphic({
          geometry: point,
          symbol: markerSymbol,
          attributes: {
            name: 'Mount Everest',
            elevation: '8,848 m'
          },
          popupTemplate: {
            title: '{name}',
            content: 'Elevation: {elevation}'
          }
        });

        viewRef.current.graphics.add(graphic);
      });

      // Track camera position
      viewRef.current.watch('camera', (camera) => {
        setCoordinates({
          lat: camera.position.latitude.toFixed(4),
          lng: camera.position.longitude.toFixed(4),
          zoom: (camera.position.z / 1000).toFixed(1)
        });
      });
    }

    return () => {
      if (viewRef.current) {
        viewRef.current.destroy();
        viewRef.current = null;
      }
    };
  }, []);

  // Fly to location
  const flyTo = (lon, lat, z, tilt = 75) => {
    if (viewRef.current) {
      viewRef.current.goTo({
        position: { longitude: lon, latitude: lat, z: z },
        tilt: tilt,
        heading: 0
      }, { duration: 3000 });
    }
  };

  return (
    <>
      <div ref={mapDiv} style={{ width: '100%', height: '100%' }} />
      
      <div className="map-controls">
        <h3>🏔️ 3D Scene View</h3>
        
        <div style={{ 
          background: '#0a0a0a', 
          padding: '10px', 
          borderRadius: '5px',
          marginTop: '10px',
          fontSize: '0.8rem'
        }}>
          <div>Lat: {coordinates.lat}°</div>
          <div>Lng: {coordinates.lng}°</div>
          <div>Alt: {coordinates.zoom} km</div>
        </div>
        
        <h4 style={{ marginTop: '15px', fontSize: '0.85rem' }}>Fly To:</h4>
        <button onClick={() => flyTo(86.925, 27.988, 15000)}>
          🏔️ Mt. Everest
        </button>
        <button onClick={() => flyTo(-73.9857, 40.7484, 2000)}>
          🗽 New York
        </button>
        <button onClick={() => flyTo(139.6917, 35.6895, 5000)}>
          🗼 Tokyo
        </button>
        <button onClick={() => flyTo(77.2090, 28.6139, 3000)}>
          🇮🇳 Delhi
        </button>
      </div>
    </>
  );
};

export default SceneView3D;