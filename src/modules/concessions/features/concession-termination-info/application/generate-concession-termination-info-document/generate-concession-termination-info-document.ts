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
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { renderPdfToBuffer } from "@/building-blocks/pdf";
import type { Concession } from "../../../concession";
import { ConcessionTerminationInfoDocumentPdf } from "../../documents/concession-termination-info-document.pdf";
import {
    buildConcessionTerminationInfoDocumentViewModel,
    concessionTerminationInfoDocumentFileName,
} from "../../documents/concession-termination-info-document-content";
import type { ConcessionTerminationInfo } from "../../domain/concession-termination-info";
import { ConcessionTerminationInfoDocument } from "../../domain/concession-termination-info-document";
import { concessionTerminationInfoDocumentRepository } from "../../infrastructure/concession-termination-info-document-repository";
import { concessionTerminationInfoRepository } from "../../infrastructure/concession-termination-info-repository";
import { loadConcessionTerminationInfoSummary } from "../concession-termination-info-summary";

export async function generateConcessionTerminationInfoDocument(
    terminationInfo: ConcessionTerminationInfo,
    concession: Concession,
): Promise<Result<{ documentId: string }>> {
    const enrichedResult = concession.ensureNotAwaitingEnrichment();
    if (!enrichedResult.isSuccess) {
        return enrichedResult;
    }

    const gateResult = terminationInfo.ensureCanGenerateDocument();
    if (!gateResult.isSuccess) {
        return gateResult;
    }

    const concessionSummary =
        await loadConcessionTerminationInfoSummary(concession);

    const readyResult = terminationInfo.markReadyForSign();
    if (!readyResult.isSuccess) {
        return readyResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.concession,
        operationType:
            applicationLogOperationType.generateConcessionTerminationInfoDocument,
    });

    const pdfBuffer = await renderPdfToBuffer(
        ConcessionTerminationInfoDocumentPdf({
            viewModel: buildConcessionTerminationInfoDocumentViewModel({
                data: terminationInfo,
                concession: concessionSummary,
                concedentName: concession.concedentName,
            }),
        }),
    );

    const documentResult = await documentService.createGeneratedDocument({
        body: pdfBuffer,
        name: concessionTerminationInfoDocumentFileName,
        contentType: "application/pdf",
        scopeId: terminationInfo.id,
    });
    if (!documentResult.isSuccess) {
        return documentResult;
    }
    const { documentId } = documentResult.value;

    const createResult = ConcessionTerminationInfoDocument.create({
        concessionTerminationInfoId: terminationInfo.id,
        documentId,
    });
    if (!createResult.isSuccess) {
        await documentService.deleteById(documentId);
        return createResult;
    }
    const { concessionTerminationInfoDocument } = createResult.value;

    try {
        await executeInTransaction(async () => {
            const existingActive =
                await concessionTerminationInfoDocumentRepository.findActive(
                    terminationInfo.id,
                );
            if (existingActive) {
                existingActive.archive();
                await concessionTerminationInfoDocumentRepository.update(
                    existingActive,
                );
            }

            await concessionTerminationInfoDocumentRepository.create(
                concessionTerminationInfoDocument,
            );

            if (
                !(await concessionTerminationInfoRepository.updateIfUnchanged(
                    terminationInfo,
                ))
            ) {
                throw new ConcessionTerminationInfoChangedError();
            }

            await writeLog({
                concessionId: concession.id,
                terminationInfoId: terminationInfo.id,
                terminationInfoDocumentId: concessionTerminationInfoDocument.id,
            });
        });
    } catch (error) {
        await documentService.deleteById(documentId);

        if (error instanceof ConcessionTerminationInfoChangedError) {
            return failure({
                kind: failureKind.state,
                messageKeyword: str.concessions.errors.invalidStatusTransition,
            });
        }

        throw error;
    }

    return success({ documentId });
}

// Thrown rather than returned: only an exception rolls back the archive and
// create writes that precede the optimistic update.
class ConcessionTerminationInfoChangedError extends Error {}
