import "server-only";

import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";

// The control is a procedure-batch concern, so whoever manages all procedures
// (the АМС administrator) manages it; no permission resource of its own exists.
const manageAllProcedures = {
    procedures: [authorizationPermissions.procedures.manageAll],
} as const;

async function requirePreliminaryControlManageAll(): Promise<void> {
    await authorizationService.requirePermissions({
        permissions: manageAllProcedures,
    });
}

export const preliminaryControlAuthorizationService = {
    requirePreliminaryControlManageAll,
};
