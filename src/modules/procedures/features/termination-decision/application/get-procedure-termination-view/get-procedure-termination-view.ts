import "server-only";

import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { getProcedure } from "../../../procedure";
import { terminationDecisionRepository } from "../../infrastructure/termination-decision-repository";

const requiredPermission = {
    procedures: [authorizationPermissions.procedures.manage],
} as const;

/**
 * What the procedure workspace chrome should offer for termination:
 * - `canStartTermination` — the procedure is terminable and has no decision yet,
 *   so it offers to start one.
 * - `terminationDecisionId` — non-null once a decision exists, which is also
 *   what unlocks the termination step in the navigation.
 * - `isTerminationDecisionDeletable` — the decision is still being prepared, so
 *   the decisions list offers to discard it.
 */
export interface ProcedureTerminationView {
    readonly procedureId: string;
    readonly canStartTermination: boolean;
    readonly terminationDecisionId: string | null;
    readonly isTerminationDecisionDeletable: boolean;
}

const noTermination = (procedureId: string): ProcedureTerminationView => ({
    procedureId,
    canStartTermination: false,
    terminationDecisionId: null,
    isTerminationDecisionDeletable: false,
});

export async function getProcedureTerminationView(
    procedureId: string,
): Promise<ProcedureTerminationView> {
    const procedure = await getProcedure(procedureId);

    if (!procedure) {
        return noTermination(procedureId);
    }

    await authorizationService.requirePermissions({
        organizationId: procedure.concedentOrganizationId,
        permissions: requiredPermission,
    });

    const terminationDecision =
        await terminationDecisionRepository.findByProcedureId(procedureId);

    // A procedure awaiting enrichment is always in a terminable stage; the
    // start control stays on screen so it can render locked with the reason.
    return {
        procedureId,
        canStartTermination:
            terminationDecision === null &&
            (procedure.isAwaitingEnrichment ||
                procedure.ensureTerminable().isSuccess),
        terminationDecisionId: terminationDecision?.id ?? null,
        isTerminationDecisionDeletable:
            terminationDecision?.isDeletable ?? false,
    };
}
