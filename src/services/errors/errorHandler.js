import { appLogger } from '../logging/logger';

export class AppError extends Error {
    constructor(message, code = 'APP_ERROR', details = null) {
        super(message);
        this.name = 'AppError';
        this.code = code;
        this.details = details;
    }
}

export function normalizeError(error, fallbackMessage = 'Unexpected error') {
    if (error instanceof AppError) return error;

    if (error instanceof Error) {
        return new AppError(error.message || fallbackMessage, 'UNEXPECTED_ERROR', {
            stack: error.stack,
        });
    }

    return new AppError(fallbackMessage, 'UNKNOWN_ERROR', {
        raw: error,
    });
}

export function handleError(error, context = {}) {
    const normalized = normalizeError(error);
    appLogger.error(normalized.message, {
        code: normalized.code,
        context,
        details: normalized.details,
    });
    return normalized;
}
