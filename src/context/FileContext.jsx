import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import { getAuthToken } from '../utils/authStorage';
import { getFiles } from '../services/api/filesApi';
import { getValidationResults } from '../services/api/validationApi';
import { createLogger } from '../services/logging/logger';

export const FileContext = createContext(null);

export function FileProvider({ children }) {
    const [files, setFiles] = useState([]);
    const [activeFileId, setActiveFileId] = useState(null);
    const [restoring, setRestoring] = useState(false);
    const loggerRef = useRef(createLogger('context:file'));
    const { isAuthenticated } = useAuth();
    const filesRef = useRef([]);

    // Keep ref in sync
    useEffect(() => { filesRef.current = files; }, [files]);

    const updateFile = useCallback((fileId, updates) => {
        setFiles(prev => prev.map(f => f.id === fileId ? { ...f, ...updates } : f));
    }, []);

    const addFiles = useCallback((newFiles) => {
        setFiles(prev => [...prev, ...newFiles]);
    }, []);

    const removeFile = useCallback((fileId) => {
        setFiles(prev => prev.filter(f => f.id !== fileId));
        setActiveFileId(prev => prev === fileId ? null : prev);
    }, []);

    const selectFile = useCallback((fileId) => {
        setActiveFileId(fileId);
    }, []);

    // Fetch user's files from backend on auth change
    const fetchUserFiles = useCallback(async () => {
        const token = getAuthToken();
        if (!token) return [];
        try {
            const response = await getFiles(token);
            return response?.files || [];
        } catch (err) {
            loggerRef.current.warn('Failed to fetch user files', { error: err.message });
            return [];
        }
    }, []);

    // Fetch validation results for a specific file
    const fetchValidation = useCallback(async (fileId) => {
        const token = getAuthToken();
        if (!token) return null;
        try {
            return await getValidationResults(fileId, token);
        } catch (err) {
            loggerRef.current.warn('Failed to fetch validation', { fileId, error: err.message });
            return null;
        }
    }, []);

    // Clear files on logout
    useEffect(() => {
        if (!isAuthenticated) {
            setFiles([]);
            setActiveFileId(null);
            setRestoring(false);
        }
    }, [isAuthenticated]);

    const activeFile = useMemo(() => files.find(f => f.id === activeFileId) || null, [files, activeFileId]);

    const value = useMemo(() => ({
        files,
        setFiles,
        activeFileId,
        activeFile,
        restoring,
        setRestoring,
        filesRef,
        updateFile,
        addFiles,
        removeFile,
        selectFile,
        setActiveFileId,
        fetchUserFiles,
        fetchValidation,
    }), [files, activeFileId, activeFile, restoring, updateFile, addFiles, removeFile, selectFile, fetchUserFiles, fetchValidation]);

    return <FileContext.Provider value={value}>{children}</FileContext.Provider>;
}

export function useFileContext() {
    const ctx = useContext(FileContext);
    if (!ctx) throw new Error('useFileContext must be used within a FileProvider');
    return ctx;
}
