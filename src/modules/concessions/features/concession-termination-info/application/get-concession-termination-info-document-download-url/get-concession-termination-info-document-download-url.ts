import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    type CreatePresignedDocumentDownloadUrlResult,
    documentService,
} from "@/building-blocks/document";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { concessionTerminationInfoDocumentReadOnlyRepository } from "../../infrastructure/concession-termination-info-document-read-only-repository";

export async function getConcessionTerminationInfoDocumentDownloadUrl(
    terminationInfoDocumentId: string,
): Promise<Result<CreatePresignedDocumentDownloadUrlResult>> {
    const reference =
        await concessionTerminationInfoDocumentReadOnlyRepository.findReferenceById(
            terminationInfoDocumentId,
        );
    if (!reference) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    const authorized =
        await concessionAuthorizationService.canManageConcessionTerminationInfo(
            { terminationInfoId: reference.concessionTerminationInfoId },
        );
    if (!authorized.isSuccess) {
        return authorized;
    }

    return await documentService.createPresignedDownloadUrl(
        reference.documentId,
    );
}
