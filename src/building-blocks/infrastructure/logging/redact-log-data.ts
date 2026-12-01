import "server-only";

import { normalizeLogKey } from "./log-context";

const redactedValue = "[REDACTED]";
const maximumDepth = 8;

const sensitiveKeyFragments = [
    "authorization",
    "certificate",
    "complainant_id",
    "cookie",
    "national_identifier",
    "password",
    "private_key",
    "saml",
    "secret",
    "set_cookie",
    "token",
    "unique_identification_number",
];

export function redactLogData(value: unknown): unknown {
    return redactValue(value, 0);
}

function redactValue(value: unknown, depth: number): unknown {
    if (value === null || value === undefined) {
        return value;
    }

    if (depth > maximumDepth) {
        return "[MAX_DEPTH]";
    }

    if (value instanceof Error) {
        return serializeError(value, depth);
    }

    if (Array.isArray(value)) {
        return value.map((item) => redactValue(item, depth + 1));
    }

    if (typeof value !== "object") {
        return value;
    }

    const record = value as Record<string, unknown>;
    const redactedRecord: Record<string, unknown> = {};

    for (const [key, childValue] of Object.entries(record)) {
        const normalizedKey = normalizeLogKey(key);
        redactedRecord[normalizedKey] = isSensitiveKey(normalizedKey)
            ? redactedValue
            : redactValue(childValue, depth + 1);
    }

    return redactedRecord;
}

function serializeError(error: Error, depth: number): Record<string, unknown> {
    return {
        name: error.name,
        message: error.message,
        stack: error.stack,
        cause:
            error.cause === undefined
                ? undefined
                : redactValue(error.cause, depth + 1),
    };
}

function isSensitiveKey(key: string): boolean {
    return sensitiveKeyFragments.some((fragment) => key.includes(fragment));
}
