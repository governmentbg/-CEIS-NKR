import "server-only";

import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { procedureBatchReadOnlyRepository } from "../../infrastructure/procedure-batch-read-only-repository";
import { procedureRepository } from "../../infrastructure/procedure-repository";

const requiredPermission = {
    procedures: [authorizationPermissions.procedures.manage],
} as const;

// Authorizes on its own because the procedures contract exposes it to arbitrary
// callers outside this module, which is a context nothing has authorized by the
// time it runs.
export async function isProcedureBatchOpen(
    procedureId: string,
): Promise<boolean> {
    const procedure = await procedureRepository.findById(procedureId);

    if (!procedure) {
        return false;
    }

    await authorizationService.requirePermissions({
        organizationId: procedure.concedentOrganizationId,
        permissions: requiredPermission,
    });

    return procedureBatchReadOnlyRepository.isOpenByProcedureId(procedureId);
}
