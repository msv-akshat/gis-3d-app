export const AUTH_TOKEN_KEY = 'bim-validator-auth-token';
export const AUTH_USER_KEY = 'bim-validator-auth-user';

export function getAuthToken() {
    return localStorage.getItem(AUTH_TOKEN_KEY);
}

export function setAuthToken(token) {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
}

export function getAuthUser() {
    try {
        const raw = localStorage.getItem(AUTH_USER_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch (_) {
        return null;
    }
}

export function setAuthUser(user) {
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
}

export function setAuthSession(token, user) {
    setAuthToken(token);
    setAuthUser(user);
}

export function clearAuthToken() {
    localStorage.removeItem(AUTH_TOKEN_KEY);
}

export function clearAuthSession() {
    clearAuthToken();
    localStorage.removeItem(AUTH_USER_KEY);
}