import "server-only";

import {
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
import type { TerminationDecision } from "../../domain/termination-decision";
import { terminationDecisionRepository } from "../../infrastructure/termination-decision-repository";

// Discards a termination decision the concedent decided not to pursue, together
// with every blob it owns: the generated decision PDFs (including the archived
// ones each regenerate leaves behind) and any file uploaded for signing that was
// never attached. All of them carry the decision id as their scope, so they are
// resolved before the decision — the only thing that ties them to anything — is
// gone.
export async function deleteTerminationDecisionUseCase(
    terminationDecision: TerminationDecision,
): Promise<Result> {
    const deletableResult = terminationDecision.ensureDeletable();
    if (!deletableResult.isSuccess) {
        return deletableResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType: applicationLogOperationType.deleteTerminationDecision,
    });

    const deleted = await executeInTransaction(async () => {
        // The guard above ran against a snapshot, so the status is re-checked in
        // the delete predicate. It goes first, so losing that race leaves the
        // transaction with nothing to undo. The repository removes the document
        // link rows with the decision, freeing the blobs they FK-restrict.
        if (
            !(await terminationDecisionRepository.deleteByIdIfDeletable(
                terminationDecision.id,
            ))
        ) {
            return false;
        }

        // Scoped blobs are listed only once the decision row is claimed. A
        // document attached concurrently is either already committed and listed
        // here, or its own transaction still sees the decision and is the write
        // that loses — either way it cannot outlive the decision as an orphan,
        // which nothing would reference since the scope is a plain column.
        const documentIds = await documentService.findIdsByScopeId(
            terminationDecision.id,
        );

        for (const documentId of documentIds) {
            await documentService.deleteById(documentId);
        }

        await writeLog({
            procedureId: terminationDecision.procedureId,
            decisionId: terminationDecision.id,
        });

        return true;
    });

    if (!deleted) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                keywords.procedures.errors.terminationDecisionNotDeletable,
        });
    }

    return success();
}
