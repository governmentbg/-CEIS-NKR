import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { documentService } from "@/building-blocks/document";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import { procedureBatchReadOnlyRepository } from "../../infrastructure/procedure-batch-read-only-repository";
import { procedureBatchRepository } from "../../infrastructure/procedure-batch-repository";

export interface CloseProcedureBatchUseCaseInput {
    readonly batchId: string;
    readonly closingDocumentId: string;
    readonly closedOn?: Date;
}

// Closes the registry file on the officer's word, with the document the closing
// report was rendered into as its closing document. A document attached by an
// upload before the report replaced it is deleted in the same transaction, as
// a replacement always was. The batch row lock serializes a double-click; the
// gate needs no guard against a concurrent procedure transition, because
// nothing can add a live procedure to a batch whose procedures have all ended —
// a repeat is created only as its source terminates, and no transition leaves
// COMPLETED or TERMINATED. `closedOn` is the server clock: it records the act,
// not a contractual date. Joins the caller's transaction, so the report is
// submitted together with the close or not at all.
export async function closeProcedureBatchUseCase({
    batchId,
    closingDocumentId,
    closedOn = new Date(),
}: CloseProcedureBatchUseCaseInput): Promise<Result> {
    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType: applicationLogOperationType.closeProcedureBatch,
    });

    return executeInTransactionForResult(async () => {
        const batch = await procedureBatchRepository.findByIdForUpdate(batchId);

        if (!batch) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.procedures.errors.batchNotFound,
            });
        }

        const documentResult = await documentService.validateForAttach({
            documentId: closingDocumentId,
            scopeId: batch.id,
        });
        if (!documentResult.isSuccess) {
            return documentResult;
        }

        const procedureStatuses =
            await procedureBatchReadOnlyRepository.findProcedureStatuses(
                batch.id,
            );

        const previousDocumentId = batch.closingDocumentId;

        const attachResult = batch.attachClosingDocument(closingDocumentId);
        if (!attachResult.isSuccess) {
            return attachResult;
        }

        const closeResult = batch.close({ closedOn, procedureStatuses });
        if (!closeResult.isSuccess) {
            return closeResult;
        }

        await procedureBatchRepository.update(batch);

        if (
            previousDocumentId !== null &&
            previousDocumentId !== closingDocumentId
        ) {
            await documentService.deleteById(previousDocumentId);
        }

        await writeLog({ batchId: batch.id, documentId: closingDocumentId });

        return success();
    });
}
