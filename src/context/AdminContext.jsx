import React, { createContext, useContext, useMemo } from 'react';
import { useAuth } from './AuthContext';

const AdminContext = createContext(null);

export function AdminProvider({ children }) {
    const { user, isAuthenticated } = useAuth();

    const value = useMemo(() => ({
        isAdmin: Boolean(isAuthenticated && user?.role === 'admin'),
        canManageRules: Boolean(isAuthenticated),
        canManageUsers: Boolean(isAuthenticated && user?.role === 'admin'),
        canApproveModels: Boolean(isAuthenticated && (user?.role === 'admin' || user?.role === 'user')),
    }), [isAuthenticated, user]);

    return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}

export function useAdmin() {
    const context = useContext(AdminContext);
    if (!context) {
        throw new Error('useAdmin must be used within an AdminProvider');
    }
    return context;
}