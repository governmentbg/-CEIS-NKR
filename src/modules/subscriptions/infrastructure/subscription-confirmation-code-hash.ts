import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

export function hashSubscriptionConfirmationCode(
    email: string,
    code: string,
): string {
    return createHmac("sha256", getConfirmationCodeHashSecret())
        .update(`subscription-code:${email}:${code}`, "utf8")
        .digest("hex");
}

export function subscriptionConfirmationCodeMatches(
    storedHash: string,
    candidateHash: string,
): boolean {
    const storedBuffer = Buffer.from(storedHash, "utf8");
    const candidateBuffer = Buffer.from(candidateHash, "utf8");

    return (
        storedBuffer.byteLength === candidateBuffer.byteLength &&
        timingSafeEqual(storedBuffer, candidateBuffer)
    );
}

function getConfirmationCodeHashSecret(): string {
    const secret =
        process.env.AUTH_IDENTIFIER_HASH_SECRET ??
        process.env.BETTER_AUTH_SECRET;

    if (!secret) {
        throw new Error(
            "AUTH_IDENTIFIER_HASH_SECRET or BETTER_AUTH_SECRET must be configured before hashing subscription confirmation codes.",
        );
    }

    return secret;
}
