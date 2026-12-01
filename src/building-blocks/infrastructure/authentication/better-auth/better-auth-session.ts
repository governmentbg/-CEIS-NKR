import type { BetterAuthOptions } from "better-auth";

export const sessionConfig = {
    expiresIn: 60 * 60 * 8, // 8 hours
    disableSessionRefresh: true,
    additionalFields: {
        activeOrganizationType: {
            type: "string",
            input: false,
            required: false,
        },
    },
} satisfies BetterAuthOptions["session"];
