import "server-only";

import { type Result, success } from "@/building-blocks/domain/result";
import { procedurePublicationRepository } from "../../infrastructure/procedure-publication-repository";

// Re-points the corrigendum an amendment owns onto its original as part of
// apply-back: a move, not a copy, so the published corrigendum (with its form
// data and stamped TED identity) joins the original's permanent history. Its
// kind and correctsPublicationId are left intact — the notice it corrects
// already belongs to the original. Runs inside the caller's transaction and
// returns whether a corrigendum was moved, so a re-delivered apply-back is a
// no-op. The decision that ordered it is linked in the same move: only here are
// both still known to belong together.
export async function reassignAmendmentCorrigendum(input: {
    readonly amendmentId: string;
    readonly targetProcedureId: string;
    readonly amendmentDecisionId: string | null;
}): Promise<Result<{ moved: boolean }>> {
    const corrigendum =
        await procedurePublicationRepository.findCorrigendumByProcedureId(
            input.amendmentId,
        );

    if (!corrigendum) {
        return success({ moved: false });
    }

    if (input.amendmentDecisionId !== null) {
        const linkResult = corrigendum.linkAmendmentDecision(
            input.amendmentDecisionId,
        );
        if (!linkResult.isSuccess) {
            return linkResult;
        }

        await procedurePublicationRepository.stampAmendmentDecision(
            corrigendum,
        );
    }

    await procedurePublicationRepository.reassignToProcedure(
        corrigendum.id,
        input.targetProcedureId,
    );

    return success({ moved: true });
}
