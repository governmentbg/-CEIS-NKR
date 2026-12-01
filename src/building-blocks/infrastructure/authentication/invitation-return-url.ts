import {
    environmentVariableNames,
    getRequiredEnvironmentValue,
} from "../environment";
import { toSafeReturnUrl } from "./safe-return-url";

const fallbackPathname = "/";
const invitationAcceptPathPrefix = "/invitation-accept";

export function isInvitationReturnUrl(
    value: FormDataEntryValue | string | null | undefined,
): boolean {
    const pathname = resolveReturnUrlPathname(value);

    return (
        pathname === invitationAcceptPathPrefix ||
        pathname.startsWith(`${invitationAcceptPathPrefix}/`)
    );
}

export function getInvitationIdFromReturnUrl(
    value: FormDataEntryValue | string | null | undefined,
): string | null {
    const pathname = resolveReturnUrlPathname(value);
    const prefix = `${invitationAcceptPathPrefix}/`;

    if (!pathname.startsWith(prefix)) {
        return null;
    }

    let invitationId: string;

    try {
        invitationId = decodeURIComponent(pathname.slice(prefix.length));
    } catch {
        return null;
    }

    return invitationId || null;
}

function resolveReturnUrlPathname(
    value: FormDataEntryValue | string | null | undefined,
): string {
    const resolved = toSafeReturnUrl(typeof value === "string" ? value : null);
    const appBaseUrl = getRequiredEnvironmentValue(
        environmentVariableNames.appBaseUrl,
    );

    try {
        return new URL(resolved, appBaseUrl).pathname;
    } catch {
        return fallbackPathname;
    }
}
