/**
 * Logger utility for consistent logging across the extension
 */
const PREFIX = '[Last Prompt Viewer]';

function formatPrefix(level) {
    // Timestamped prefix to make log streams easier to scan
    return `${new Date().toISOString()} ${PREFIX} [${level}]`;
}

function log(method, level, msg, data) {
    const prefix = formatPrefix(level);
    if (typeof msg === 'string') {
        console[method](`${prefix} ${msg}`, ...data);
        return;
    }

    console[method](prefix, msg, ...data);
}

export const Logger = {
    info(msg, ...data) {
        log('info', 'INFO', msg, data);
    },

    warn(msg, ...data) {
        log('warn', 'WARN', msg, data);
    },

    error(msg, ...data) {
        log('error', 'ERROR', msg, data);
    },

    debug(msg, ...data) {
        log('debug', 'DEBUG', msg, data);
    }
};
