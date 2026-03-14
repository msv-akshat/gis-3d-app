import { apiRequest } from '../../config/api';
import { setAuthSession, clearAuthSession } from '../../utils/authStorage';

export async function registerUser(payload) {
    const response = await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
    });

    if (response?.token) {
        setAuthSession(response.token, response.user || null);
    }

    return response;
}

export async function loginUser(payload) {
    const response = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
    });

    if (response?.token) {
        setAuthSession(response.token, response.user || null);
    }

    return response;
}

export function logoutUser() {
    clearAuthSession();
}