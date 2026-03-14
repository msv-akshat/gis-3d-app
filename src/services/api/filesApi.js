import { apiRequest, buildApiUrl } from '../../config/api';

export async function uploadIfcFile({ file, anchor, token }) {
    const formData = new FormData();
    formData.append('file', file, file.name);
    formData.append('status', 'uploaded');
    formData.append('approvalStatus', 'pending');
    formData.append('units', 'meters');

    if (anchor?.lat !== undefined) formData.append('latitude', String(anchor.lat));
    if (anchor?.lon !== undefined) formData.append('longitude', String(anchor.lon));
    if (anchor?.alt !== undefined && anchor?.alt !== null) formData.append('altitude', String(anchor.alt));
    if (anchor?.heading !== undefined) formData.append('heading', String(anchor.heading));
    if (anchor?.pitch !== undefined) formData.append('pitch', String(anchor.pitch));
    if (anchor?.roll !== undefined) formData.append('roll', String(anchor.roll));
    if (anchor?.scale !== undefined) formData.append('scale', String(anchor.scale));

    return apiRequest('/files/upload', {
        method: 'POST',
        body: formData,
        headers: {
            Authorization: `Bearer ${token}`,
        },
    });
}

export const uploadBimFile = uploadIfcFile;

export async function getFiles(token) {
    return apiRequest('/files', {
        headers: {
            Authorization: `Bearer ${token}`,
        },
    });
}

export async function getFileById(fileId, token) {
    return apiRequest(`/files/${fileId}`, {
        headers: {
            Authorization: `Bearer ${token}`,
        },
    });
}

export async function getFileProgress(fileId, token) {
    return apiRequest(`/files/${fileId}/progress`, {
        headers: {
            Authorization: `Bearer ${token}`,
        },
    });
}

export async function deleteFile(fileId, token) {
    return apiRequest(`/files/${fileId}`, {
        method: 'DELETE',
        headers: {
            Authorization: `Bearer ${token}`,
        },
    });
}

export async function downloadFileBlob(fileId, token) {
    const url = buildApiUrl(`/files/${fileId}/download`);
    const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
        throw new Error('Failed to download BIM file');
    }
    return response.blob();
}

export async function updateFilePlacement(fileId, placementData, token) {
    return apiRequest(`/files/${fileId}/placement`, {
        method: 'PUT',
        body: JSON.stringify(placementData),
        headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
        },
    });
}