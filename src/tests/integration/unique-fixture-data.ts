export function uniqueName(base: string): string {
    return `${base} ${uniqueSuffix()}`;
}

export function uniqueEmail(localPart: string): string {
    return `${localPart}-${uniqueSuffix()}@example.test`;
}

export function uniqueIpAddress(): string {
    const suffix = uniqueSuffix();
    const octet = (offset: number) =>
        Number.parseInt(suffix.slice(offset, offset + 2), 16);

    return `${(octet(0) % 223) + 1}.${octet(2)}.${octet(4)}.${octet(6)}`;
}

function uniqueSuffix(): string {
    return globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 8);
}
