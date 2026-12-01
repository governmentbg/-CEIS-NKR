import "server-only";

export const authorizationErrorCode = {
    activeOrganizationRequired: "active_organization_required",
    activeUserRequired: "active_user_required",
    permissionDenied: "permission_denied",
} as const;

export type AuthorizationErrorCode =
    (typeof authorizationErrorCode)[keyof typeof authorizationErrorCode];

export class AuthorizationError extends Error {
    readonly code: AuthorizationErrorCode;

    private constructor({
        code,
        message,
    }: {
        code: AuthorizationErrorCode;
        message: string;
    }) {
        super(message);
        this.code = code;
        this.name = "AuthorizationError";
    }

    static activeOrganizationRequired(): AuthorizationError {
        return new AuthorizationError({
            code: authorizationErrorCode.activeOrganizationRequired,
            message: "Current user does not have an active organization.",
        });
    }

    static activeUserRequired(): AuthorizationError {
        return new AuthorizationError({
            code: authorizationErrorCode.activeUserRequired,
            message: "Current user is required.",
        });
    }

    static permissionDenied(): AuthorizationError {
        return new AuthorizationError({
            code: authorizationErrorCode.permissionDenied,
            message: "Current user does not have the required permissions.",
        });
    }
}
