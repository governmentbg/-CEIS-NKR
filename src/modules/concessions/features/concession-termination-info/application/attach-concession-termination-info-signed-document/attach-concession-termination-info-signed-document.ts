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
import type { Concession } from "../../../concession";
import type { ConcessionTerminationInfo } from "../../domain/concession-termination-info";
import {
    isSignedConcessionTerminationInfoAllowedContentType,
    signedConcessionTerminationInfoMaxSizeBytes,
} from "../../domain/signed-concession-termination-info-document";
import { concessionTerminationInfoRepository } from "../../infrastructure/concession-termination-info-repository";

export async function attachConcessionTerminationInfoSignedDocument(
    terminationInfo: ConcessionTerminationInfo,
    concession: Concession,
    signedDocumentId: string,
): Promise<Result> {
    const enrichedResult = concession.ensureNotAwaitingEnrichment();
    if (!enrichedResult.isSuccess) {
        return enrichedResult;
    }

    const attachResult = await documentService.validateForAttach({
        documentId: signedDocumentId,
        scopeId: terminationInfo.id,
    });
    if (!attachResult.isSuccess) {
        return attachResult;
    }

    const signedDocument = attachResult.value;
    if (
        !isSignedConcessionTerminationInfoAllowedContentType(
            signedDocument.contentType,
        )
    ) {
        return failure({
            kind: failureKind.validation,
            messageKeyword:
                str.concessions.errors.signedTerminationInfoFileInvalidType,
        });
    }

    if (signedDocument.size > signedConcessionTerminationInfoMaxSizeBytes) {
        return failure({
            kind: failureKind.validation,
            messageKeyword:
                str.concessions.errors.signedTerminationInfoFileTooLarge,
        });
    }

    const signResult = terminationInfo.attachSignedDocument(signedDocumentId);
    if (!signResult.isSuccess) {
        return signResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.concession,
        operationType:
            applicationLogOperationType.attachConcessionTerminationInfoSignedDocument,
    });

    const persisted = await executeInTransaction(async () => {
        if (
            !(await concessionTerminationInfoRepository.updateIfUnchanged(
                terminationInfo,
            ))
        ) {
            return false;
        }

        const { replacedDocumentId } = signResult.value;
        if (replacedDocumentId) {
            await documentService.deleteById(replacedDocumentId);
        }

        await writeLog({
            concessionId: terminationInfo.concessionId,
            terminationInfoId: terminationInfo.id,
        });

        return true;
    });
    if (!persisted) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.concessions.errors.invalidStatusTransition,
        });
    }

    return success();
}
