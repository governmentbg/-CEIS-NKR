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
import { isPublishedConcessionStatus } from "../../../concession";
import { ConcessionTerminationInfoStatus } from "../../domain/concession-termination-info-status";
import { concessionTerminationInfoReadOnlyRepository } from "../../infrastructure/concession-termination-info-read-only-repository";
import type { GetPublicConcessionTerminationInfoDocumentDownloadUrlInput } from "./get-public-concession-termination-info-document-download-url.validation";

// The signed file of a published record, for anonymous download, provided the
// concession it belongs to is itself public.
export async function getPublicConcessionTerminationInfoDocumentDownloadUrl({
    terminationInfoId,
}: GetPublicConcessionTerminationInfoDocumentDownloadUrlInput): Promise<
    Result<CreatePresignedDocumentDownloadUrlResult>
> {
    const target =
        await concessionTerminationInfoReadOnlyRepository.findPublicDownloadTargetById(
            terminationInfoId,
        );

    if (
        target?.status !== ConcessionTerminationInfoStatus.Published ||
        target.signedDocumentId === null ||
        target.isAmendmentWorkingCopy ||
        target.concessionPublicationNumber === null ||
        !isPublishedConcessionStatus(target.concessionStatus)
    ) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    return await documentService.createPresignedDownloadUrl(
        target.signedDocumentId,
    );
}
