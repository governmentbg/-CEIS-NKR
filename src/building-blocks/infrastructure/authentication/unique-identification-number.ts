import "server-only";

import { createHmac } from "node:crypto";

export function getUniqueIdentificationNumberHash(value: string) {
    const secret =
        process.env.AUTH_IDENTIFIER_HASH_SECRET ??
        process.env.BETTER_AUTH_SECRET;

    if (!secret) {
        throw new Error(
            "AUTH_IDENTIFIER_HASH_SECRET or BETTER_AUTH_SECRET must be configured before hashing identifiers.",
        );
    }

    return createHmac("sha256", secret).update(`uin:${value}`).digest("hex");
}
