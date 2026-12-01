import "server-only";

export const logLevels = {
    debug: 10,
    info: 20,
    warn: 30,
    error: 40,
    fatal: 50,
} as const;

export type LogLevel = keyof typeof logLevels;
const defaultLogLevel: LogLevel = "error";

export function parseLogLevel(value: string): LogLevel {
    const normalizedValue = value.trim().toLowerCase();

    if (isLogLevel(normalizedValue)) {
        return normalizedValue;
    }

    return defaultLogLevel;
}

export function shouldLog(level: LogLevel, minimumLevel: LogLevel): boolean {
    return logLevels[level] >= logLevels[minimumLevel];
}

function isLogLevel(value: string): value is LogLevel {
    return value in logLevels;
}
