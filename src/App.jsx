import React, { useState } from 'react';
import { Routes, Route, Link, useLocation } from 'react-router-dom';

// ArcGIS Components
import BasicGlobe from './components/ArcGIS/BasicGlobe';
import SceneView3D from './components/ArcGIS/SceneView3D';
import TerrainView from './components/ArcGIS/TerrainView';

// Cesium Components
import CesiumGlobe from './components/Cesium/CesiumGlobe';
import CesiumTerrain from './components/Cesium/CesiumTerrain';
import CesiumBimTileset from './components/Cesium/CesiumBimTileset';

// Styles
import './styles/App.css';

function App() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const location = useLocation();

  const menuItems = [
    {
      category: "ArcGIS Engine",
      items: [
        { path: "/", label: "🌍 Basic Globe" },
        { path: "/arcgis/scene3d", label: "🏔️ 3D Scene" },
        { path: "/arcgis/terrain", label: "⛰️ Terrain View" },
      ]
    },
    {
      category: "Cesium Engine",
      items: [
        { path: "/cesium/globe", label: "🌐 Cesium Globe" },
        { path: "/cesium/terrain", label: "🗻 Cesium Terrain" },
      ]
    },
    {
      category: "BIM Integration",
      items: [
        { path: "/cesium/bim", label: "🏗️ Advanced BIM Viewer" },
      ]
    }
  ];

  return (
    <div className="app">
      {/* Header */}
      <header className="header">
        <div className="header-left">
          <button
            className="menu-toggle"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label="Toggle navigation"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="3" y1="12" x2="21" y2="12"></line>
              <line x1="3" y1="6" x2="21" y2="6"></line>
              <line x1="3" y1="18" x2="21" y2="18"></line>
            </svg>
          </button>
          <div className="app-brand">
            <span className="brand-icon">✨</span>
            <h1>GeoSpace 3D</h1>
          </div>
        </div>
        <div className="header-info">
          <span className="badge">Advanced Engine</span>
        </div>
      </header>

      <div className="main-container">
        {/* Sidebar */}
        <aside className={`sidebar ${sidebarOpen ? 'open' : 'closed'}`}>
          <nav>
            {menuItems.map((category, idx) => (
              <div key={idx} className="nav-category">
                <h3>{category.category}</h3>
                <ul>
                  {category.items.map((item) => (
                    <li key={item.path}>
                      <Link
                        to={item.path}
                        className={location.pathname === item.path ? 'active' : ''}
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>

          <div className="info-box">
            <h4>📚 Current View</h4>
            <p>{location.pathname === '/' ? 'Basic Globe' : location.pathname.split('/').pop()}</p>
          </div>
        </aside>

        {/* Main Content */}
        <main className="map-container">
          <Routes>
            {/* ArcGIS Routes */}
            <Route path="/" element={<BasicGlobe />} />
            <Route path="/arcgis/scene3d" element={<SceneView3D />} />
            <Route path="/arcgis/terrain" element={<TerrainView />} />

            {/* Cesium Routes */}
            <Route path="/cesium/globe" element={<CesiumGlobe />} />
            <Route path="/cesium/terrain" element={<CesiumTerrain />} />
            <Route path="/cesium/bim" element={<CesiumBimTileset />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default App;