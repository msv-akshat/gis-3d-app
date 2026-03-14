import { apiRequest } from '../../config/api';

export async function startValidationRun({ fileId, placement, ruleConfig, token }) {
    return apiRequest('/validation/run', {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
            fileId,
            placement,
            ruleConfig,
        }),
    });
}

export async function getValidationResults(fileId, token) {
    return apiRequest(`/validation/${fileId}`, {
        headers: {
            Authorization: `Bearer ${token}`,
        },
    });
}