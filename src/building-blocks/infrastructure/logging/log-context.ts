import "server-only";

export type LogContext = Record<string, unknown>;

export function normalizeLogKey(key: string): string {
    return key
        .replaceAll(/([a-z0-9])([A-Z])/g, "$1_$2")
        .replaceAll(/[\s.-]+/g, "_")
        .toLowerCase();
}
