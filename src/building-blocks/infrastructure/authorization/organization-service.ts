import "server-only";

import { headers } from "next/headers";
import { str } from "../../application/localization";
import {
    failure,
    failureKind,
    type Result,
    type ResultError,
    success,
} from "../../domain/result";
import { getAuth } from "../authentication/better-auth";
import { authorizationService } from "./authorization-service";
import {
    getBetterAuthErrorCode,
    getBetterAuthErrorStatus,
} from "./better-auth-error";
import { authorizationRoleNames, splitRoleValue } from "./permissions";

type AuthorizationRoleName =
    (typeof authorizationRoleNames)[keyof typeof authorizationRoleNames];

const knownRoleNames = new Set<string>(Object.values(authorizationRoleNames));

async function addOrganizationMember({
    organizationId,
    requestHeaders,
    role,
    userId,
}: {
    readonly organizationId: string;
    readonly requestHeaders?: Headers;
    readonly role: string;
    readonly userId: string;
}): Promise<Result> {
    try {
        await getAuth().api.addMember({
            body: {
                organizationId,
                role: parseRoleNames(role),
                userId,
            },
            headers: requestHeaders ?? (await headers()),
        });

        return success();
    } catch (error) {
        const resultError = toAddMemberResultError(error);

        if (!resultError) {
            throw error;
        }

        return failure(resultError);
    }
}

async function setActiveOrganization({
    organizationId,
    requestHeaders,
}: {
    readonly organizationId: string;
    readonly requestHeaders?: Headers;
}): Promise<Result> {
    await authorizationService.requireNotBlockedOrganization(organizationId);

    try {
        await getAuth().api.setActiveOrganization({
            body: {
                organizationId,
            },
            headers: requestHeaders ?? (await headers()),
        });

        return success();
    } catch (error) {
        return failure(toSetActiveOrganizationResultError(error));
    }
}

// Better Auth's API only accepts the role names it was configured with.
function parseRoleNames(role: string): AuthorizationRoleName[] {
    const roleNames = splitRoleValue(role);

    if (roleNames.length === 0 || !roleNames.every(isAuthorizationRoleName)) {
        throw new Error(`Unknown organization role value: ${role}`);
    }

    return roleNames;
}

function isAuthorizationRoleName(
    value: string,
): value is AuthorizationRoleName {
    return knownRoleNames.has(value);
}

type OrganizationServiceErrorCode =
    | "already_member"
    | "membership_limit_reached"
    | "organization_not_found"
    | "unauthorized"
    | "unknown";

// Only the outcomes a user can act on become results; anything else Better Auth
// reports while adding a member is an unexpected failure and keeps propagating.
function toAddMemberResultError(error: unknown): ResultError | null {
    switch (toOrganizationServiceErrorCode(error)) {
        case "already_member":
            return {
                kind: failureKind.state,
                messageKeyword:
                    str.core.invitations.errors.alreadyMemberOfOrganization,
            };
        case "membership_limit_reached":
            return {
                kind: failureKind.state,
                messageKeyword:
                    str.core.invitations.errors.membershipLimitReached,
            };
        case "organization_not_found":
            return {
                kind: failureKind.notFound,
                messageKeyword:
                    str.core.invitations.errors.organizationUnavailable,
            };
        default:
            return null;
    }
}

function toSetActiveOrganizationResultError(error: unknown): ResultError {
    const code = toOrganizationServiceErrorCode(error);

    if (code === "organization_not_found") {
        return {
            kind: failureKind.notFound,
            messageKeyword: str.core.invitations.errors.organizationUnavailable,
        };
    }

    if (code === "unauthorized") {
        return {
            kind: failureKind.state,
            messageKeyword: str.core.invitations.errors.authenticationRequired,
        };
    }

    return {
        kind: failureKind.state,
        messageKeyword:
            str.core.invitations.errors.activeOrganizationSelectionFailed,
    };
}

function toOrganizationServiceErrorCode(
    error: unknown,
): OrganizationServiceErrorCode {
    const status = getBetterAuthErrorStatus(error);
    const code = getBetterAuthErrorCode(error);

    if (status === 401) {
        return "unauthorized";
    }

    switch (code) {
        case "ORGANIZATION_MEMBERSHIP_LIMIT_REACHED":
        case "Organization membership limit reached":
            return "membership_limit_reached";
        case "ORGANIZATION_NOT_FOUND":
        case "Organization not found":
            return "organization_not_found";
        case "USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION":
        case "User is already a member of this organization":
            return "already_member";
        default:
            return "unknown";
    }
}

export const organizationService = {
    addOrganizationMember,
    setActiveOrganization,
};
