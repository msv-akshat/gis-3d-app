import React from 'react';
import { SYSTEM_PROFILE } from '../../config/validationProfile';

const TopHeader = ({ user, isAdmin, isAuthenticated, onOpenAuth, onLogout, onOpenRules, fileCount }) => (
    <header className="bv-top-header">
        <div className="bv-top-header__left">
            <div className="bv-top-header__logo">BV</div>
            <div className="bv-top-header__title">BIM IFC Validation</div>
            <div className="bv-top-header__sep" />
            <span className="bv-chip bv-chip--accent bv-chip--dot">{SYSTEM_PROFILE.deployment.frontend}</span>
            <span className="bv-chip bv-chip--success bv-chip--dot">{SYSTEM_PROFILE.deployment.backend}</span>
            {fileCount > 0 && <span className="bv-chip">{fileCount} file{fileCount === 1 ? '' : 's'}</span>}
        </div>

        <div className="bv-top-header__right">
            <button className="bv-btn" onClick={onOpenRules} title="Rules configuration">⚙ Rules</button>
            {isAuthenticated ? (
                <div className="bv-user-pill">
                    <div className="bv-user-pill__avatar">{(user?.name || 'U')[0].toUpperCase()}</div>
                    <div className="bv-user-pill__info">
                        <div className="bv-user-pill__name">{user?.name || 'User'}</div>
                        <div className="bv-user-pill__role">{isAdmin ? 'Admin' : user?.role || 'User'}</div>
                    </div>
                    <button className="bv-btn bv-btn--sm bv-btn--danger" onClick={onLogout}>Logout</button>
                </div>
            ) : (
                <button className="bv-btn bv-btn--primary" onClick={onOpenAuth}>Sign In</button>
            )}
        </div>
    </header>
);

export default TopHeader;