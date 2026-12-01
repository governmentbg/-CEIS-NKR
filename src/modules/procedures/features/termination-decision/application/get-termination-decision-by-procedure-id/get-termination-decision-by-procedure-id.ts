import "server-only";

import type { TerminationDecision } from "../../domain/termination-decision";
import { terminationDecisionRepository } from "../../infrastructure/termination-decision-repository";

export function getTerminationDecisionByProcedureId(
    procedureId: string,
): Promise<TerminationDecision | null> {
    return terminationDecisionRepository.findByProcedureId(procedureId);
}
