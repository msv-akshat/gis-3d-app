import React from 'react';

const WelcomeBanner = ({ activeFile }) => {
    const route = activeFile?.route?.routedTo || 'Ready';
    const cls = route === 'Approved' ? 'ok' : route === 'Rejected' ? 'bad' : 'idle';

    return (
        <div className="bv-status-banner">
            <div>
                <div className="bv-status-banner__label">Workflow Status</div>
                <div className="bv-status-banner__title">
                    {activeFile ? activeFile.name : 'BIM Validation Workspace'}
                </div>
                <div className="bv-status-banner__desc">
                    {activeFile
                        ? `${activeFile.elements?.length || 0} elements · ${activeFile.validationReport?.compliance?.totalRules || 0} rules`
                        : 'Upload IFC models for automated validation'}
                </div>
            </div>
            <div className={`bv-status-banner__badge bv-status-banner__badge--${cls}`}>{route}</div>
        </div>
    );
};

export default WelcomeBanner;