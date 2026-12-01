import "server-only";

import { redirect } from "next/navigation";

import { type Keyword, str } from "@/building-blocks/application/localization";
import { uuIdSchema } from "@/building-blocks/application/validation";
import { OrganizationType } from "@/building-blocks/domain/organization-type";
import {
    authorizationService,
    organizationService,
} from "@/building-blocks/infrastructure/authorization";

export type OrganizationWorkspacePath =
    | "/admin"
    | "/concedent"
    | `/concedent/${string}`;

export function getWorkspacePathForOrganizationType(
    organizationType: OrganizationType,
    organizationId?: string | null,
): OrganizationWorkspacePath {
    switch (organizationType) {
        case OrganizationType.SystemAdmin:
            return "/admin";
        case OrganizationType.Concedent:
            return organizationId
                ? `/concedent/${organizationId}`
                : "/concedent";
    }
}

export async function getCurrentWorkspacePath(): Promise<
    OrganizationWorkspacePath | "/"
> {
    const currentUser = await authorizationService.getCurrentUserContext();

    if (
        currentUser?.activeOrganizationType &&
        currentUser.activeOrganizationId
    ) {
        return getWorkspacePathForOrganizationType(
            currentUser.activeOrganizationType,
            currentUser.activeOrganizationId,
        );
    }

    return "/";
}

export type OrganizationWorkspaceLink = {
    readonly titleKeyword: Keyword;
    readonly url: OrganizationWorkspacePath;
};

export async function getCurrentWorkspaceLink(): Promise<OrganizationWorkspaceLink | null> {
    const currentUser = await authorizationService.getCurrentUserContext();
    const organizationType = currentUser?.activeOrganizationType;
    const organizationId = currentUser?.activeOrganizationId;

    if (!organizationType || !organizationId) {
        return null;
    }

    return {
        titleKeyword: str.core.workspaces.commonTitle,
        url: getWorkspacePathForOrganizationType(
            organizationType,
            organizationId,
        ),
    };
}

export async function redirectLoggedInUserToWorkspace(): Promise<void> {
    const currentUser = await authorizationService.getCurrentUserContext();

    if (!currentUser) {
        redirect("/login");
    }

    if (
        currentUser.activeOrganizationType &&
        currentUser.activeOrganizationId
    ) {
        redirect(
            getWorkspacePathForOrganizationType(
                currentUser.activeOrganizationType,
                currentUser.activeOrganizationId,
            ),
        );
    }

    redirect("/no-organization");
}

export async function requireCurrentOrganizationWorkspace(
    requiredOrganizationType: OrganizationType,
): Promise<void> {
    const currentUser = await getRequiredCurrentUserContext();
    const organizationType = currentUser.activeOrganizationType;
    const organizationId = currentUser.activeOrganizationId;

    if (organizationType === requiredOrganizationType) {
        return;
    }

    if (organizationType && organizationId) {
        redirect(
            getWorkspacePathForOrganizationType(
                organizationType,
                organizationId,
            ),
        );
    }

    redirect("/no-organization");
}

export async function redirectToCurrentConcedentWorkspace(): Promise<void> {
    const currentUser = await getRequiredCurrentUserContext();

    if (
        currentUser.activeOrganizationType === OrganizationType.Concedent &&
        currentUser.activeOrganizationId
    ) {
        redirect(
            getWorkspacePathForOrganizationType(
                currentUser.activeOrganizationType,
                currentUser.activeOrganizationId,
            ),
        );
    }

    if (
        currentUser.activeOrganizationType &&
        currentUser.activeOrganizationId
    ) {
        redirect(
            getWorkspacePathForOrganizationType(
                currentUser.activeOrganizationType,
                currentUser.activeOrganizationId,
            ),
        );
    }

    redirect("/no-organization");
}

export async function requireConcedentOrganizationWorkspace(
    organizationId: string,
): Promise<void> {
    if (!uuIdSchema.safeParse(organizationId).success) {
        redirect("/");
    }

    const result = await organizationService.setActiveOrganization({
        organizationId,
    });

    if (!result.isSuccess) {
        redirect("/");
    }

    const currentUser = await getRequiredCurrentUserContext();

    if (
        currentUser.activeOrganizationId !== organizationId ||
        currentUser.activeOrganizationType !== OrganizationType.Concedent
    ) {
        redirect("/");
    }
}

async function getRequiredCurrentUserContext() {
    const currentUser = await authorizationService.getCurrentUserContext();

    if (!currentUser) {
        redirect("/login");
    }

    return currentUser;
}
