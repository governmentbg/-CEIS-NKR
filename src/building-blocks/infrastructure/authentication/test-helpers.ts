import "server-only";

import { isTestEnvironment } from "../environment";

import { getAuth } from "./better-auth";

// Minimal view of the better-auth testUtils helpers we use. Conditionally
// spreading the plugin breaks `ctx.test` type inference, so we cast.
interface AuthTestHelpers {
    createUser(
        overrides?: Record<string, unknown>,
    ): Record<string, unknown> & { id: string };
    saveUser(
        user: Record<string, unknown> & { id: string },
    ): Promise<Record<string, unknown> & { id: string }>;
    addMember(opts: {
        userId: string;
        organizationId: string;
        role?: string;
    }): Promise<unknown>;
    getAuthHeaders(opts: { userId: string }): Promise<Headers>;
}

export async function getAuthTestHelpers(): Promise<AuthTestHelpers> {
    if (!isTestEnvironment()) {
        throw new Error(
            "Auth test helpers are only available in the testing environment.",
        );
    }

    const context = (await getAuth().$context) as unknown as {
        test?: AuthTestHelpers;
    };

    if (!context.test) {
        throw new Error("better-auth testUtils plugin is not enabled.");
    }

    return context.test;
}
