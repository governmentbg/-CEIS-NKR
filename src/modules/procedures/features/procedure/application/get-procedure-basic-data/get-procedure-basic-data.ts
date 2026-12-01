import "server-only";

import { cache } from "react";

import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
// Imported by file path rather than the owning feature's barrel: it already
// depends on the procedure feature, so routing this back-edge through its index
// would make the feature dependency graph cyclic.
import { isProcedureSubjectLockedByOpeningNotice } from "../../../procedure-publication/application/is-procedure-subject-locked";
import { ProcedureStatus } from "../../domain/procedure-status";
import type { ProcedureBasicData } from "../../infrastructure/models/procedure-read-models";
import { procedureReadOnlyRepository } from "../../infrastructure/procedure-read-only-repository";

const requiredPermission = {
    procedures: [authorizationPermissions.procedures.manage],
} as const;

// Memoized per request so the detail layout and the page's generateMetadata,
// which cannot share a fetch, resolve the procedure once. The authorization
// check is inside the memoized call, which is correct: one request is one
// caller, so a cached answer cannot leak across users.
export const getProcedureBasicData = cache(async function getProcedureBasicData(
    procedureId: string,
): Promise<ProcedureBasicData | null> {
    const procedure =
        await procedureReadOnlyRepository.findBasicDataById(procedureId);

    // A soft-deleted draft is gone as far as every screen is concerned — the
    // same "not found" as a row that never existed, so the workspace layout
    // 404s on it exactly like it does on a bad id, without leaking to an
    // unauthorized caller that it once did.
    if (!procedure || procedure.status === ProcedureStatus.Deleted) {
        return null;
    }

    await authorizationService.requirePermissions({
        organizationId: procedure.concedentOrganizationId,
        permissions: requiredPermission,
    });

    const isSubjectLocked =
        await isProcedureSubjectLockedByOpeningNotice(procedure);

    return { ...procedure, isSubjectLocked };
});
