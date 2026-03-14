import React, { useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';

const initialState = {
    name: '',
    email: '',
    password: '',
    role: 'user',
};

const LoginPanel = ({ isOpen, onClose }) => {
    const { login, register, loading, error, clearError } = useAuth();
    const [mode, setMode] = useState('login');
    const [form, setForm] = useState(initialState);

    const title = useMemo(() => mode === 'login' ? 'Login Module' : 'Register Account', [mode]);

    if (!isOpen) return null;

    const handleChange = (event) => {
        const { name, value } = event.target;
        setForm((prev) => ({ ...prev, [name]: value }));
    };

    const handleModeChange = (nextMode) => {
        clearError();
        setMode(nextMode);
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        const payload = mode === 'login'
            ? { email: form.email, password: form.password }
            : { name: form.name, email: form.email, password: form.password, role: form.role };

        await (mode === 'login' ? login(payload) : register(payload));
        setForm(initialState);
        onClose();
    };

    return (
        <div className="bv-modal-backdrop" onClick={onClose}>
            <div className="bv-auth-modal" onClick={(event) => event.stopPropagation()}>
                <div className="bv-auth-modal__header">
                    <div>
                        <div className="bv-section-title">{title}</div>
                        <div className="bv-auth-modal__subtitle">Authenticate against the Render API with JWT-backed sessions.</div>
                    </div>
                    <button className="results-close" onClick={onClose}>✕</button>
                </div>

                <div className="bv-auth-tabs">
                    <button type="button" className={`bv-auth-tab ${mode === 'login' ? 'active' : ''}`} onClick={() => handleModeChange('login')}>Login</button>
                    <button type="button" className={`bv-auth-tab ${mode === 'register' ? 'active' : ''}`} onClick={() => handleModeChange('register')}>Register</button>
                </div>

                <form className="bv-auth-form" onSubmit={handleSubmit}>
                    {mode === 'register' ? (
                        <label className="bv-auth-field">
                            <span>Name</span>
                            <input name="name" value={form.name} onChange={handleChange} required />
                        </label>
                    ) : null}

                    <label className="bv-auth-field">
                        <span>Email</span>
                        <input type="email" name="email" value={form.email} onChange={handleChange} required />
                    </label>

                    <label className="bv-auth-field">
                        <span>Password</span>
                        <input type="password" name="password" value={form.password} onChange={handleChange} required />
                    </label>

                    {mode === 'register' ? (
                        <label className="bv-auth-field">
                            <span>Role</span>
                            <select name="role" value={form.role} onChange={handleChange}>
                                <option value="user">User</option>
                                <option value="admin">Admin</option>
                            </select>
                        </label>
                    ) : null}

                    {error ? <div className="bv-auth-error">{error}</div> : null}

                    <button className="bv-primary-button" type="submit" disabled={loading}>
                        {loading ? 'Submitting…' : mode === 'login' ? 'Login' : 'Create Account'}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default LoginPanel;