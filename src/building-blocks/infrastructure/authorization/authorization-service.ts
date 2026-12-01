import "server-only";

import { headers } from "next/headers";
import { forbidden, unauthorized } from "next/navigation";
import { cache } from "react";
import { type CultureType, toCultureType } from "../../domain/culture-type";
import { organizationStatus } from "../../domain/organization-status";
import { OrganizationType } from "../../domain/organization-type";
import { activeOrganizationReadOnlyRepository } from "../authentication/active-organization-read-only-repository";
import { getAuth } from "../authentication/better-auth";

import { logger } from "../logging";

import { isNotOrganizationMemberError } from "./better-auth-error";
import type { AuthorizationPermissionSet } from "./permissions";

type AuthorizationPermissionRequest = {
    permissions: AuthorizationPermissionSet;
    organizationId?: string;
    requestHeaders?: Headers;
};

export type CurrentUserContextModel = {
    activeOrganizationId: string | null;
    activeOrganizationType: OrganizationType | null;
    culture: CultureType;
    id: string;
    email: string;
    firstName: string;
    imageDocumentId: string | null;
    imageUrl: string | null;
    lastName: string | null;
    middleName: string | null;
    phone: string | null;
    workPosition: string | null;
};

async function getCurrentUserContext(
    requestHeaders?: Headers,
): Promise<CurrentUserContextModel | null> {
    // Only the ambient-headers path is memoized: react's cache keys on argument
    // identity, so a caller-supplied Headers instance would never hit the cache
    // and would let one request's headers serve another's lookup.
    if (requestHeaders) {
        return await loadCurrentUserContext(requestHeaders);
    }

    return await loadAmbientCurrentUserContext();
}

const loadAmbientCurrentUserContext = cache(
    async (): Promise<CurrentUserContextModel | null> =>
        loadCurrentUserContext(await headers()),
);

async function loadCurrentUserContext(
    resolvedHeaders: Headers,
): Promise<CurrentUserContextModel | null> {
    const session = await getAuth().api.getSession({
        headers: resolvedHeaders,
    });

    if (!session) {
        return null;
    }

    return {
        activeOrganizationId: session.session.activeOrganizationId ?? null,
        activeOrganizationType: session.session.activeOrganizationType
            ? toOrganizationType(session.session.activeOrganizationType)
            : null,
        culture: toCultureType(session.user.culture),
        email: session.user.email,
        firstName: session.user.name ?? "",
        id: session.user.id,
        imageDocumentId: session.user.imageDocumentId ?? null,
        imageUrl: session.user.image ?? null,
        lastName: session.user.lastName ?? null,
        middleName: session.user.middleName ?? null,
        phone: session.user.phone ?? null,
        workPosition: session.user.workPosition ?? null,
    };
}

async function getRequiredCurrentUserContext(
    requestHeaders?: Headers,
): Promise<CurrentUserContextModel> {
    const currentUser = await getCurrentUserContext(requestHeaders);

    if (!currentUser) {
        unauthorized();
    }

    return currentUser;
}

async function getRequiredCurrentActiveOrganization(
    requestHeaders?: Headers,
): Promise<{ id: string; type: OrganizationType }> {
    const currentUser = await getRequiredCurrentUserContext(requestHeaders);

    if (
        !currentUser.activeOrganizationId ||
        !currentUser.activeOrganizationType
    ) {
        forbidden();
    }

    return {
        id: currentUser.activeOrganizationId,
        type: currentUser.activeOrganizationType,
    };
}

async function isUserLoggedIn(): Promise<boolean> {
    return !!(await getCurrentUserContext());
}

async function hasPermissions({
    organizationId,
    permissions,
    requestHeaders,
}: AuthorizationPermissionRequest): Promise<boolean> {
    if (!hasAnyPermissions(permissions)) {
        return false;
    }

    if (!(await isOrganizationActive(organizationId, requestHeaders))) {
        return false;
    }

    const body: {
        organizationId?: string;
        permissions: Record<string, string[]>;
    } = {
        permissions: toBetterAuthPermissionRequest(permissions),
    };

    if (organizationId) {
        body.organizationId = organizationId;
    }

    try {
        const result = await getAuth().api.hasPermission({
            body,
            headers: requestHeaders ?? (await headers()),
        });

        return result.success;
    } catch (error) {
        if (isNotOrganizationMemberError(error)) {
            logger.debug(
                "authorizationService.hasPermissions denied: not an organization member",
                { organizationId },
            );
            return false;
        }

        logger.error(error, "authorizationService.hasPermissions", {
            organizationId,
        });
        return false;
    }
}

async function requirePermissions(
    request: AuthorizationPermissionRequest,
): Promise<void> {
    const isAuthorized = await hasPermissions(request);

    if (!isAuthorized) {
        forbidden();
    }
}

async function requireNotBlockedOrganization(
    organizationId: string,
): Promise<void> {
    const status =
        await activeOrganizationReadOnlyRepository.findOrganizationStatusById(
            organizationId,
        );

    if (!status || status === organizationStatus.blocked) {
        forbidden();
    }
}

async function isOrganizationActive(
    organizationId: string | undefined,
    requestHeaders?: Headers,
): Promise<boolean> {
    const targetOrganizationId =
        organizationId ??
        (await getCurrentUserContext(requestHeaders))?.activeOrganizationId ??
        null;

    if (!targetOrganizationId) {
        return false;
    }

    const status =
        await activeOrganizationReadOnlyRepository.findOrganizationStatusById(
            targetOrganizationId,
        );

    return status !== organizationStatus.blocked;
}

function hasAnyPermissions(permissions: AuthorizationPermissionSet): boolean {
    return Object.values(permissions).some(
        (resourcePermissions) => (resourcePermissions?.length ?? 0) > 0,
    );
}

function toBetterAuthPermissionRequest(
    permissions: AuthorizationPermissionSet,
): Record<string, string[]> {
    const permissionRequest: Record<string, string[]> = {};

    if (permissions.organization?.length) {
        permissionRequest.organization = [...permissions.organization];
    }

    if (permissions.employee?.length) {
        permissionRequest.member = [...permissions.employee];
    }

    if (permissions.invitation?.length) {
        permissionRequest.invitation = [...permissions.invitation];
    }

    if (permissions.registry?.length) {
        permissionRequest.registry = [...permissions.registry];
    }

    if (permissions.concedents?.length) {
        permissionRequest.concedents = [...permissions.concedents];
    }

    if (permissions.procedures?.length) {
        permissionRequest.procedures = [...permissions.procedures];
    }

    if (permissions.concessions?.length) {
        permissionRequest.concessions = [...permissions.concessions];
    }

    if (permissions.user?.length) {
        permissionRequest.user = [...permissions.user];
    }

    if (permissions.fileAndFolder?.length) {
        permissionRequest.fileAndFolder = [...permissions.fileAndFolder];
    }

    if (permissions.publicContent?.length) {
        permissionRequest.publicContent = [...permissions.publicContent];
    }

    if (permissions.news?.length) {
        permissionRequest.news = [...permissions.news];
    }

    if (permissions.systemPages?.length) {
        permissionRequest.systemPages = [...permissions.systemPages];
    }

    return permissionRequest;
}

function toOrganizationType(value: string): OrganizationType {
    switch (value) {
        case OrganizationType.SystemAdmin:
            return OrganizationType.SystemAdmin;
        case OrganizationType.Concedent:
            return OrganizationType.Concedent;
        default:
            throw new Error(
                `Unknown organization type returned by session: ${value}`,
            );
    }
}

export const authorizationService = {
    getCurrentUserContext,
    getRequiredCurrentUserContext,
    getRequiredCurrentActiveOrganization,
    hasPermissions,
    isUserLoggedIn,
    requireNotBlockedOrganization,
    requirePermissions,
};
