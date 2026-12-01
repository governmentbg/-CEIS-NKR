import "server-only";

import {
    type ApplicationLogOperationType,
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { documentService } from "@/building-blocks/document";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import type { ConcessionaireSelectionDecision } from "../../domain/concessionaire-selection-decision";
import { ConcessionaireSelectionDecisionKind } from "../../domain/concessionaire-selection-decision-kind";
import { concessionaireSelectionDecisionRepository } from "../../infrastructure/concessionaire-selection-decision-repository";

const operationTypeByKind: Record<
    ConcessionaireSelectionDecisionKind,
    ApplicationLogOperationType
> = {
    [ConcessionaireSelectionDecisionKind.FirstRanked]:
        applicationLogOperationType.deleteSelectionDecision,
    [ConcessionaireSelectionDecisionKind.SecondRanked]:
        applicationLogOperationType.deleteSecondRankSelectionDecision,
};

// Discards a selection decision that is still being prepared, together with
// every blob it owns: the generated decision PDFs (including the archived ones
// each regenerate leaves behind) and any file uploaded for signing that was
// never attached. All of them carry the decision id as their scope, so they are
// resolved before the decision — the only thing that ties them to anything — is
// gone.
export async function deleteConcessionaireSelectionDecisionUseCase(
    decision: ConcessionaireSelectionDecision,
): Promise<Result> {
    const deletableResult = decision.ensureDeletable();
    if (!deletableResult.isSuccess) {
        return deletableResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType: operationTypeByKind[decision.kind],
    });

    const deleted = await executeInTransaction(async () => {
        // The guard above ran against a snapshot, so the status is re-checked in
        // the delete predicate. It goes first, so losing that race leaves the
        // transaction with nothing to undo.
        if (
            !(await concessionaireSelectionDecisionRepository.deleteByIdIfDeletable(
                decision.id,
            ))
        ) {
            return false;
        }

        const documentIds = await documentService.findIdsByScopeId(decision.id);

        for (const documentId of documentIds) {
            await documentService.deleteById(documentId);
        }

        await writeLog({
            procedureId: decision.procedureId,
            decisionId: decision.id,
        });

        return true;
    });

    if (!deleted) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                keywords.procedures.errors
                    .concessionaireSelectionDecisionNotDeletable,
        });
    }

    return success();
}
