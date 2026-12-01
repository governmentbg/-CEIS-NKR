import "server-only";

import type { ConcessionaireSelectionDecision } from "../../domain/concessionaire-selection-decision";
import { concessionaireSelectionDecisionRepository } from "../../infrastructure/concessionaire-selection-decision-repository";

// Every concessionaire-selection decision of a procedure, first-ranked before
// second-ranked, for the navigation and the decisions list.
export function getConcessionaireSelectionDecisions(
    procedureId: string,
): Promise<readonly ConcessionaireSelectionDecision[]> {
    return concessionaireSelectionDecisionRepository.findAllByProcedureId(
        procedureId,
    );
}
