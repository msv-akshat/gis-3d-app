import { apiRequest } from '../../config/api';

export async function getReports(fileId, token) {
    return apiRequest(`/reports/${fileId}`, {
        headers: {
            Authorization: `Bearer ${token}`,
        },
    });
}