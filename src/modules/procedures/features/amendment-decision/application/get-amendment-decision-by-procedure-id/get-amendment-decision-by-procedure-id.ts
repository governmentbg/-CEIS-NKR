import "server-only";

import type { AmendmentDecision } from "../../domain/amendment-decision";
import { amendmentDecisionRepository } from "../../infrastructure/amendment-decision-repository";

export function getAmendmentDecisionByProcedureId(
    procedureId: string,
): Promise<AmendmentDecision | null> {
    return amendmentDecisionRepository.findByProcedureId(procedureId);
}
