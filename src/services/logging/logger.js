const LOG_LEVELS = {
    debug: 10,
    info: 20,
    warn: 30,
    error: 40,
};

const DEFAULT_LEVEL = import.meta.env.DEV ? 'debug' : 'info';

function safeStringify(value) {
    try {
        return JSON.stringify(value);
    } catch (_) {
        return '[unserializable]';
    }
}

function shouldLog(currentLevel, targetLevel) {
    return LOG_LEVELS[targetLevel] >= LOG_LEVELS[currentLevel];
}

export function createLogger(scope = 'app', level = DEFAULT_LEVEL) {
    function log(targetLevel, message, meta = null) {
        if (!shouldLog(level, targetLevel)) return;

        const timestamp = new Date().toISOString();
        const payload = {
            ts: timestamp,
            level: targetLevel.toUpperCase(),
            scope,
            message,
            meta,
        };

        const line = `[${payload.ts}] [${payload.level}] [${payload.scope}] ${payload.message}`;
        if (targetLevel === 'error') {
            // Keep native error object visibility in dev tools.
            console.error(line, meta ?? '');
        } else if (targetLevel === 'warn') {
            console.warn(line, meta ?? '');
        } else {
            console.log(line, meta ?? '');
        }

        return payload;
    }

    return {
        debug: (message, meta) => log('debug', message, meta),
        info: (message, meta) => log('info', message, meta),
        warn: (message, meta) => log('warn', message, meta),
        error: (message, meta) => log('error', message, meta),
        child: (childScope) => createLogger(`${scope}:${childScope}`, level),
        withLevel: (newLevel) => createLogger(scope, newLevel),
        serialize: safeStringify,
    };
}

export const appLogger = createLogger('bim-validator');
