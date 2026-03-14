export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export function buildApiUrl(pathname) {
    const normalized = pathname.startsWith('/') ? pathname : `/${pathname}`;
    return `${API_BASE_URL}${normalized}`;
}

export async function apiRequest(pathname, options = {}) {
    const response = await fetch(buildApiUrl(pathname), {
        ...options,
        headers: {
            ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
            ...(options.headers || {}),
        },
    });

    const contentType = response.headers.get('content-type') || '';
    const payload = contentType.includes('application/json')
        ? await response.json()
        : await response.text();

    if (!response.ok) {
        const message = typeof payload === 'string' ? payload : payload?.message || 'API request failed';
        throw new Error(message);
    }

    return payload;
}