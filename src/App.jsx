import React from 'react';
import { Routes, Route } from 'react-router-dom';
import BimValidator from './components/BimValidator/BimValidator';
import './styles/global.css';

function App() {
  return (
    <div className="app">
      <Routes>
        <Route path="/*" element={<BimValidator />} />
      </Routes>
    </div>
  );
}

export default App;