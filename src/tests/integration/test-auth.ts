import { getAuthTestHelpers } from "@/building-blocks/infrastructure/authentication";

import { setCurrentRequestHeaders } from "./context";
import {
    findSeededSystemAdministrator,
    findSeededSystemModerator,
} from "./test-repository";

// Mints a real better-auth session (testUtils plugin) for the given user and
// installs the session headers so a Server Action's internal `await headers()`
// resolves an authenticated session for that user.
export async function signInAsUser(
    userId: string,
): Promise<{ userId: string }> {
    const test = await getAuthTestHelpers();

    const headers = await test.getAuthHeaders({ userId });
    setCurrentRequestHeaders(headers);

    return { userId };
}

// Signs in as the already-seeded system administrator (system_global_administrator
// on the system-admin organization).
export async function signInAsSeededSystemAdministrator(): Promise<{
    userId: string;
}> {
    const administrator = await findSeededSystemAdministrator();

    return signInAsUser(administrator.id);
}

// Signs in as the shared system-moderator employee seeded once for the whole
// integration run (see seed-shared-fixtures.ts), reused by every test that
// only needs to act as a system moderator rather than a specific individual.
export async function signInAsSeededSystemModerator(): Promise<{
    userId: string;
}> {
    const moderator = await findSeededSystemModerator();

    return signInAsUser(moderator.id);
}

// Clears the installed session headers so subsequent Server Action calls run as
// an unauthenticated request.
export function signOut(): void {
    setCurrentRequestHeaders(new Headers());
}
