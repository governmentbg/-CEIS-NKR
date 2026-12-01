import "server-only";

import type { OpeningDecision } from "../../domain/opening-decision";
import { openingDecisionRepository } from "../../infrastructure/opening-decision-repository";

export function getOpeningDecisionByProcedureId(
    procedureId: string,
): Promise<OpeningDecision | null> {
    return openingDecisionRepository.findByProcedureId(procedureId);
}
