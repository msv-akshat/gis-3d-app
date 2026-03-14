import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { loginUser, logoutUser, registerUser } from '../services/api/authApi';
import { clearAuthSession, getAuthToken, getAuthUser } from '../utils/authStorage';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [token, setToken] = useState(() => getAuthToken());
    const [user, setUser] = useState(() => getAuthUser());
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        setToken(getAuthToken());
        setUser(getAuthUser());
    }, []);

    const login = useCallback(async (payload) => {
        setLoading(true);
        setError('');
        try {
            const response = await loginUser(payload);
            setToken(response?.token || null);
            setUser(response?.user || null);
            return response;
        } catch (authError) {
            setError(authError.message);
            throw authError;
        } finally {
            setLoading(false);
        }
    }, []);

    const register = useCallback(async (payload) => {
        setLoading(true);
        setError('');
        try {
            const response = await registerUser(payload);
            setToken(response?.token || null);
            setUser(response?.user || null);
            return response;
        } catch (authError) {
            setError(authError.message);
            throw authError;
        } finally {
            setLoading(false);
        }
    }, []);

    const logout = useCallback(() => {
        logoutUser();
        clearAuthSession();
        setToken(null);
        setUser(null);
        setError('');
    }, []);

    const value = useMemo(() => ({
        token,
        user,
        loading,
        error,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        logout,
        clearError: () => setError(''),
    }), [token, user, loading, error, login, register, logout]);

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}