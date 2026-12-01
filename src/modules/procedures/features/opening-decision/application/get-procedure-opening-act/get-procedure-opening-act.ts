import "server-only";

import { cache } from "react";

import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { getProcedure } from "../../../procedure";
// Imported by file path rather than the termination-decision barrel: that
// feature's document generation reads this use case, so routing the read back
// through its index would make the two features import each other's barrels.
import { getTerminationDecisionByProcedureId } from "../../../termination-decision/application/get-termination-decision-by-procedure-id/get-termination-decision-by-procedure-id";
import { getOpeningDecisionByProcedureId } from "../get-opening-decision-by-procedure-id/get-opening-decision-by-procedure-id";

export type ProcedureOpeningAct =
    | {
          readonly kind: "openingDecision";
          readonly decisionId: string;
          readonly isSigned: boolean;
          readonly decisionNumber: string | null;
          readonly decisionDate: Date | null;
      }
    | {
          readonly kind: "repeatTerminationDecision";
          readonly decisionId: string;
          readonly sourceProcedureId: string;
          readonly isSigned: boolean;
          readonly decisionNumber: string | null;
          readonly decisionDate: Date | null;
      };

// What opened the procedure: its own opening decision, or — for a repeat — the
// decision that terminated the procedure it repeats (ADR 0039). An amendment
// resolves its original, as the opening-decision page does. Null for a
// procedure migrated without an opening decision. Memoized per request because
// the workspace menu, the publish checklist and the decision pages all ask in
// one render.
export const getProcedureOpeningAct = cache(
    async (procedureId: string): Promise<ProcedureOpeningAct | null> => {
        const procedure = await getProcedure(procedureId);
        if (!procedure) {
            return null;
        }

        const openedProcedure =
            procedure.amendmentOfProcedureId === null
                ? procedure
                : await getProcedure(procedure.amendmentOfProcedureId);
        if (!openedProcedure) {
            return null;
        }

        if (openedProcedure.repeatOfProcedureId !== null) {
            return resolveRepeatTerminationDecision(
                openedProcedure.repeatOfProcedureId,
            );
        }

        const openingDecision = await getOpeningDecisionByProcedureId(
            openedProcedure.id,
        );
        if (!openingDecision) {
            return null;
        }

        return {
            kind: "openingDecision",
            decisionId: openingDecision.id,
            isSigned: openingDecision.ensureSigned().isSuccess,
            decisionNumber: openingDecision.decisionNumber,
            decisionDate: openingDecision.decisionDate,
        };
    },
);

const requiredPermission = {
    procedures: [authorizationPermissions.procedures.manage],
} as const;

// The module root exports this guarded read. Sibling features call
// getProcedureOpeningAct from behind their own page, action or layout check.
export const getAuthorizedProcedureOpeningAct = cache(
    async (procedureId: string): Promise<ProcedureOpeningAct | null> => {
        const procedure = await getProcedure(procedureId);
        if (!procedure) {
            return null;
        }

        await authorizationService.requirePermissions({
            organizationId: procedure.concedentOrganizationId,
            permissions: requiredPermission,
        });

        return getProcedureOpeningAct(procedureId);
    },
);

async function resolveRepeatTerminationDecision(
    sourceProcedureId: string,
): Promise<ProcedureOpeningAct | null> {
    const terminationDecision =
        await getTerminationDecisionByProcedureId(sourceProcedureId);
    if (!terminationDecision) {
        return null;
    }

    return {
        kind: "repeatTerminationDecision",
        decisionId: terminationDecision.id,
        sourceProcedureId,
        isSigned: terminationDecision.ensureSigned().isSuccess,
        decisionNumber: terminationDecision.decisionNumber,
        decisionDate: terminationDecision.decisionDate,
    };
}
