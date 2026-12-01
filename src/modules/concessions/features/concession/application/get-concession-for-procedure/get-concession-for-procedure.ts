import "server-only";

import { cache } from "react";

import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { concessionReadOnlyRepository } from "../../infrastructure/concession-read-only-repository";
import type { ConcessionProcedureOriginView } from "../../infrastructure/models/concession-read-models";

const requiredPermission = {
    concessions: [authorizationPermissions.concessions.manage],
} as const;

/**
 * The concession a completed procedure produced, for the procedure workspace to
 * link on to. Returns null while the procedure has produced none.
 *
 * Authorizes on its own because the procedure layout calls it, which has
 * authorized the procedure's organization but not the concession's, and answers
 * null rather than throwing when the caller may not open that concession: a
 * banner nobody may follow is not shown.
 */
export const getConcessionForProcedure = cache(
    async (
        procedureId: string,
    ): Promise<ConcessionProcedureOriginView | null> => {
        const concession =
            await concessionReadOnlyRepository.findByProcedureIdReference(
                procedureId,
            );

        if (!concession) {
            return null;
        }

        const isAuthorized = await authorizationService.hasPermissions({
            organizationId: concession.concedentOrganizationId,
            permissions: requiredPermission,
        });

        return isAuthorized ? concession : null;
    },
);
