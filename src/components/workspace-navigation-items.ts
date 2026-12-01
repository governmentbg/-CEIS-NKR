import "server-only";

import { cache } from "react";

import {
    getTranslator,
    type Keyword,
    str,
} from "@/building-blocks/application/localization";
import { OrganizationType } from "@/building-blocks/domain/organization-type";
import {
    type AuthorizationPermissionSet,
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";

import type { TranslatedNavigationItem } from "./workspace-nav-links";

type WorkspaceNavigationItem = {
    group?: "main" | "organization" | "content-library" | "application-log";
    keyword: Keyword;
    order: number;
    requiredPermissions: AuthorizationPermissionSet;
    url: string;
};

export type WorkspaceNavigation = {
    ariaLabel: string;
    items: readonly TranslatedNavigationItem[];
};

const adminNavigationItems = [
    {
        keyword: str.core.workspaces.navigation.concedents,
        order: 20,
        requiredPermissions: {
            concedents: [authorizationPermissions.concedents.manageAll],
        },
        url: "/admin/concedents",
    },
    {
        keyword: str.core.workspaces.navigation.users,
        order: 30,
        requiredPermissions: {
            user: [authorizationPermissions.user.list],
        },
        url: "/admin/users",
    },
    {
        group: "content-library",
        keyword: str.core.workspaces.navigation.filesAndFolders,
        order: 70,
        requiredPermissions: {
            fileAndFolder: [authorizationPermissions.fileAndFolder.manageAll],
        },
        url: `/admin/file-management`,
    },
    {
        group: "content-library",
        keyword: str.core.workspaces.navigation.publicContent,
        order: 72,
        requiredPermissions: {
            publicContent: [authorizationPermissions.publicContent.manageAll],
        },
        url: "/admin/public-content",
    },
    {
        group: "content-library",
        keyword: str.core.workspaces.navigation.news,
        order: 74,
        requiredPermissions: {
            news: [authorizationPermissions.news.manageAll],
        },
        url: "/admin/news",
    },
    {
        group: "content-library",
        keyword: str.core.workspaces.navigation.systemPages,
        order: 76,
        requiredPermissions: {
            systemPages: [authorizationPermissions.systemPages.manageAll],
        },
        url: "/admin/system-pages",
    },
    {
        group: "content-library",
        keyword: str.core.workspaces.navigation.preliminaryControl,
        order: 78,
        requiredPermissions: {
            procedures: [authorizationPermissions.procedures.manageAll],
        },
        url: "/admin/preliminary-controls",
    },
    {
        group: "organization",
        keyword: str.core.workspaces.navigation.employees,
        order: 92,
        requiredPermissions: {
            employee: [authorizationPermissions.employee.update],
        },
        url: "/admin/employees",
    },
    {
        group: "organization",
        keyword: str.core.workspaces.navigation.invitations,
        order: 94,
        requiredPermissions: {
            invitation: [authorizationPermissions.invitation.create],
        },
        url: "/admin/invitations",
    },
    {
        group: "application-log",
        keyword: str.core.workspaces.navigation.applicationLog,
        order: 110,
        requiredPermissions: {
            registry: [authorizationPermissions.registry.viewAudit],
        },
        url: "/admin/application-log",
    },
] satisfies readonly WorkspaceNavigationItem[];

function getConcedentNavigationItems(
    organizationId: string,
): readonly WorkspaceNavigationItem[] {
    return [
        {
            keyword: str.core.workspaces.navigation.procedures,
            order: 30,
            requiredPermissions: {
                procedures: [authorizationPermissions.procedures.manage],
            },
            url: `/concedent/${organizationId}/procedures`,
        },
        {
            keyword: str.core.workspaces.navigation.concessions,
            order: 40,
            requiredPermissions: {
                concessions: [authorizationPermissions.concessions.manage],
            },
            url: `/concedent/${organizationId}/concessions`,
        },
        {
            group: "content-library",
            keyword: str.core.workspaces.navigation.filesAndFolders,
            order: 70,
            requiredPermissions: {
                fileAndFolder: [authorizationPermissions.fileAndFolder.manage],
            },
            url: `/concedent/${organizationId}/file-management`,
        },
        {
            group: "organization",
            keyword: str.core.workspaces.navigation.concedentProfile,
            order: 90,
            requiredPermissions: {
                concedents: [authorizationPermissions.concedents.view],
            },
            url: `/concedent/${organizationId}/concedent-profile`,
        },
        {
            group: "organization",
            keyword: str.core.workspaces.navigation.employees,
            order: 92,
            requiredPermissions: {
                employee: [authorizationPermissions.employee.update],
            },
            url: `/concedent/${organizationId}/employees`,
        },
        {
            group: "organization",
            keyword: str.core.workspaces.navigation.invitations,
            order: 94,
            requiredPermissions: {
                invitation: [authorizationPermissions.invitation.create],
            },
            url: `/concedent/${organizationId}/invitations`,
        },
    ] satisfies readonly WorkspaceNavigationItem[];
}

export async function getWorkspaceNavigation(): Promise<WorkspaceNavigation | null> {
    const [t, visibleItems] = await Promise.all([
        getTranslator(),
        getVisibleWorkspaceItems(),
    ]);

    if (!visibleItems) {
        return null;
    }

    return {
        ariaLabel: t(str.core.workspaces.navigation.label),
        items: visibleItems.map((item) => ({
            group: item.group ?? "main",
            label: t(item.keyword),
            url: item.url,
        })),
    };
}

export async function getFirstVisibleWorkspaceUrl(
    organizationId?: string,
): Promise<string | null> {
    const visibleItems = await getVisibleWorkspaceItems(organizationId);

    return visibleItems?.[0]?.url ?? null;
}

// Callers that know the route's organization pass it so the links target that
// workspace. Without it the session's active organization is used: the (private)
// parent layout renders before the concedent child layout calls
// setActiveOrganization, so on a direct deep-link to a not-yet-active concedent
// workspace the nav reflects the previously active organization for one render
// and self-corrects on the next navigation. This is view-only: never derive
// permissions or page behavior from it.
//
// Memoized for the request: the workspace layout and the workspace index page
// both need this list, and each item costs a `hasPermissions` round-trip that
// react's `cache` is what stops from running twice.
const getVisibleWorkspaceItems = cache(
    async (
        organizationId?: string,
    ): Promise<readonly WorkspaceNavigationItem[] | null> => {
        const currentUser = await authorizationService.getCurrentUserContext();

        if (
            !currentUser?.activeOrganizationType ||
            !currentUser.activeOrganizationId
        ) {
            return null;
        }

        return await getVisibleNavigationItems(
            getNavigationItemsForOrganization(
                currentUser.activeOrganizationType,
                organizationId ?? currentUser.activeOrganizationId,
            ),
        );
    },
);

function getNavigationItemsForOrganization(
    organizationType: OrganizationType,
    organizationId: string,
): readonly WorkspaceNavigationItem[] {
    switch (organizationType) {
        case OrganizationType.SystemAdmin:
            return adminNavigationItems;
        case OrganizationType.Concedent:
            return getConcedentNavigationItems(organizationId);
    }
}

async function getVisibleNavigationItems(
    items: readonly WorkspaceNavigationItem[],
): Promise<WorkspaceNavigationItem[]> {
    const permissionResults = await Promise.all(
        items.map(async (item) => ({
            canAccess: await authorizationService.hasPermissions({
                permissions: item.requiredPermissions,
            }),
            item,
        })),
    );

    return permissionResults
        .filter((result) => result.canAccess)
        .map((result) => result.item)
        .sort((first, second) => first.order - second.order);
}
