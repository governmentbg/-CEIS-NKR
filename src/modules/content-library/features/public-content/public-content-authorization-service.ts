import "server-only";

import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";

const manageAllPublicContent = {
    publicContent: [authorizationPermissions.publicContent.manageAll],
} as const;

async function requirePublicContentManageAll(): Promise<void> {
    await authorizationService.requirePermissions({
        permissions: manageAllPublicContent,
    });
}

async function hasPublicContentManageAll(): Promise<boolean> {
    return authorizationService.hasPermissions({
        permissions: manageAllPublicContent,
    });
}

export const publicContentAuthorizationService = {
    hasPublicContentManageAll,
    requirePublicContentManageAll,
};
