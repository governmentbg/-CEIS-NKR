import "server-only";

import { amendmentDecisionRepository } from "../../infrastructure/amendment-decision-repository";

// Re-points the amendment-decision an amendment owns onto its original as part of
// apply-back: a move, not a copy, so the signed decision (with its generated and
// countersigned documents, which stay scoped by the unchanged decision id) joins
// the original's permanent history instead of being deleted with the amendment.
// The original accumulates one decision per applied amendment. Runs inside the
// caller's transaction and returns whether a decision was moved, so a re-delivered
// apply-back is a no-op.
export async function reassignAmendmentDecision(input: {
    readonly amendmentId: string;
    readonly targetProcedureId: string;
}): Promise<{ moved: boolean; amendmentDecisionId: string | null }> {
    const amendmentDecision =
        await amendmentDecisionRepository.findByProcedureId(input.amendmentId);

    if (!amendmentDecision) {
        return { moved: false, amendmentDecisionId: null };
    }

    await amendmentDecisionRepository.reassignToProcedure(
        amendmentDecision.id,
        input.targetProcedureId,
    );

    return { moved: true, amendmentDecisionId: amendmentDecision.id };
}
