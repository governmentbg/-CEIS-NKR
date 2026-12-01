export const uuidVersion = "v7" as const;

let lastTimestampMs = 0;
let sequence = 0;

export function createUuid(): string {
    const timestampMs = getNextTimestampMs();
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);

    let timestamp = BigInt(timestampMs);

    for (let index = 5; index >= 0; index -= 1) {
        bytes[index] = Number(timestamp & 0xffn);
        timestamp >>= 8n;
    }

    bytes[6] = 0x70 | ((sequence >> 8) & 0x0f);
    bytes[7] = sequence & 0xff;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;

    return [
        toHex(bytes.subarray(0, 4)),
        toHex(bytes.subarray(4, 6)),
        toHex(bytes.subarray(6, 8)),
        toHex(bytes.subarray(8, 10)),
        toHex(bytes.subarray(10, 16)),
    ].join("-");
}

function getNextTimestampMs(): number {
    const now = Date.now();

    if (now > lastTimestampMs) {
        lastTimestampMs = now;
        sequence = 0;
        return lastTimestampMs;
    }

    if (sequence < 0xfff) {
        sequence += 1;
        return lastTimestampMs;
    }

    lastTimestampMs += 1;
    sequence = 0;
    return lastTimestampMs;
}

function toHex(bytes: Uint8Array): string {
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
        "",
    );
}
