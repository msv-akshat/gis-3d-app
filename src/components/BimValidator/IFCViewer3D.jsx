import React, { Suspense, lazy } from 'react';

const MapContainer = lazy(() => import('./MapContainer'));

const IFCViewer3D = (props) => {
    return (
        <Suspense fallback={<div className="bim-map-notice"><span>Loading 3D viewer…</span></div>}>
            <MapContainer {...props} />
        </Suspense>
    );
};

export default IFCViewer3D;