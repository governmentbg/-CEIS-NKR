import "server-only";

import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { getProcedure, ProcedureStatus } from "../../../procedure";
import { ConcessionaireSelectionDecisionKind } from "../../domain/concessionaire-selection-decision-kind";
import { concessionaireSelectionDecisionRepository } from "../../infrastructure/concessionaire-selection-decision-repository";

const requiredPermission = {
    procedures: [authorizationPermissions.procedures.manage],
} as const;

export interface ProcedureConcessionaireSelectionDecisionRow {
    readonly id: string;
    readonly kind: ConcessionaireSelectionDecisionKind;
    readonly isDeletable: boolean;
}

/**
 * What the concessionaire-selection step should offer for a procedure:
 * - `canStartSelection` — the procedure is open and has no award
 *   decision yet, so the step offers to start one.
 * - `canStartSecondRankSelection` — the award decision is signed but the
 *   participant it determined did not honour it, so чл. 121, ал. 2 ЗК allows a
 *   second-place award.
 * - `decisions` — every selection decision of the procedure, in kind order.
 */
export interface ProcedureConcessionaireSelectionView {
    readonly procedureId: string;
    readonly concedentOrganizationId: string | null;
    readonly canStartSelection: boolean;
    readonly canStartSecondRankSelection: boolean;
    readonly decisions: readonly ProcedureConcessionaireSelectionDecisionRow[];
}

const noSelection = (
    procedureId: string,
): ProcedureConcessionaireSelectionView => ({
    procedureId,
    concedentOrganizationId: null,
    canStartSelection: false,
    canStartSecondRankSelection: false,
    decisions: [],
});

export async function getProcedureConcessionaireSelectionView(
    procedureId: string,
): Promise<ProcedureConcessionaireSelectionView> {
    const procedure = await getProcedure(procedureId);

    if (!procedure) {
        return noSelection(procedureId);
    }

    await authorizationService.requirePermissions({
        organizationId: procedure.concedentOrganizationId,
        permissions: requiredPermission,
    });

    const decisions =
        await concessionaireSelectionDecisionRepository.findAllByProcedureId(
            procedureId,
        );

    const firstRanked = decisions.find(
        (decision) =>
            decision.kind === ConcessionaireSelectionDecisionKind.FirstRanked,
    );
    const secondRanked = decisions.find(
        (decision) =>
            decision.kind === ConcessionaireSelectionDecisionKind.SecondRanked,
    );
    // Awaiting enrichment the selection is deferred rather than unavailable, so
    // the start control stays on screen and renders locked with the reason.
    const isOpen = procedure.isAwaitingEnrichment
        ? procedure.status === ProcedureStatus.Open
        : procedure.ensureOpen().isSuccess;

    return {
        procedureId,
        concedentOrganizationId: procedure.concedentOrganizationId,
        canStartSelection: firstRanked === undefined && isOpen,
        canStartSecondRankSelection:
            secondRanked === undefined &&
            isOpen &&
            (firstRanked?.ensureSigned().isSuccess ?? false),
        decisions: decisions.map((decision) => ({
            id: decision.id,
            kind: decision.kind,
            isDeletable: decision.isDeletable,
        })),
    };
}
