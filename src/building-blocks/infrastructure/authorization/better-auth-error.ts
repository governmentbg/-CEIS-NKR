import "server-only";

const notOrganizationMemberErrorCodes: ReadonlySet<string> = new Set([
    "USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION",
    "USER_IS_NOT_A_MEMBER_OF_THIS_ORGANIZATION",
    "User is not a member of the organization",
    "User is not a member of this organization",
]);

export function getBetterAuthErrorStatus(error: unknown): number | null {
    if (!error || typeof error !== "object") {
        return null;
    }

    const record = error as Record<string, unknown>;
    const status = record.status ?? record.statusCode;

    return typeof status === "number" ? status : null;
}

export function getBetterAuthErrorCode(error: unknown): string | null {
    if (!error || typeof error !== "object") {
        return null;
    }

    const record = error as Record<string, unknown>;
    const body = record.body;

    if (body && typeof body === "object") {
        const bodyRecord = body as Record<string, unknown>;
        const code = bodyRecord.code ?? bodyRecord.message;

        if (typeof code === "string") {
            return code;
        }
    }

    const code = record.code ?? record.message;

    return typeof code === "string" ? code : null;
}

export function isNotOrganizationMemberError(error: unknown): boolean {
    const code = getBetterAuthErrorCode(error);

    return code !== null && notOrganizationMemberErrorCodes.has(code);
}
