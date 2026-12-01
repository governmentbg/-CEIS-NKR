import "server-only";

import type { ConcessionaireSelectionDecision } from "../../domain/concessionaire-selection-decision";
import { selectEffectiveConcessionaireSelectionDecision } from "../../domain/effective-concessionaire-selection-decision";
import { concessionaireSelectionDecisionRepository } from "../../infrastructure/concessionaire-selection-decision-repository";

// The decision that determines the concessionaire of a procedure — the
// second-place one once it exists, otherwise the first-ranked one.
export async function getEffectiveConcessionaireSelectionDecision(
    procedureId: string,
): Promise<ConcessionaireSelectionDecision | null> {
    const decisions =
        await concessionaireSelectionDecisionRepository.findAllByProcedureId(
            procedureId,
        );

    return selectEffectiveConcessionaireSelectionDecision(decisions);
}
