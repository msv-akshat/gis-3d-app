import React, { useEffect, useRef } from 'react';
import Map from '@arcgis/core/Map';
import SceneView from '@arcgis/core/views/SceneView';
import esriConfig from '@arcgis/core/config';
import '@arcgis/core/assets/esri/themes/dark/main.css';

// Set API Key
esriConfig.apiKey = import.meta.env.VITE_ARCGIS_API_KEY;

const BasicGlobe = () => {
  const mapDiv = useRef(null);
  const viewRef = useRef(null);

  useEffect(() => {
    if (mapDiv.current && !viewRef.current) {
      // Initialize Map
      const map = new Map({
        basemap: 'satellite',
        ground: 'world-elevation'
      });

      // Initialize SceneView (3D)
      viewRef.current = new SceneView({
        container: mapDiv.current,
        map: map,
        camera: {
          position: {
            longitude: 78.9629,
            latitude: 20.5937,
            z: 15000000
          },
          tilt: 0,
          heading: 0
        },
        environment: {
          background: {
            type: 'color',
            color: [0, 0, 0, 1]
          },
          starsEnabled: true,
          atmosphereEnabled: true
        },
        ui: {
          components: ['zoom', 'compass', 'navigation-toggle']
        }
      });

      // Log when view is ready
      viewRef.current.when(() => {
        console.log('✅ Basic Globe loaded successfully!');
      });
    }

    // Cleanup on unmount
    return () => {
      if (viewRef.current) {
        viewRef.current.destroy();
        viewRef.current = null;
      }
    };
  }, []);

  return (
    <>
      <div 
        ref={mapDiv} 
        style={{ 
          width: '100%', 
          height: '100%' 
        }} 
      />
      
      {/* Info Overlay */}
      <div className="map-controls">
        <h3>🌍 Basic Globe</h3>
        <p style={{ fontSize: '0.8rem', color: '#aaa', marginTop: '10px' }}>
          Drag to rotate<br/>
          Scroll to zoom<br/>
          Right-click to tilt
        </p>
      </div>
    </>
  );
};

export default BasicGlobe;