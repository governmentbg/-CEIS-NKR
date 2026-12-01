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
import { concessionExecutionInfoReadOnlyRepository } from "../../infrastructure/concession-execution-info-read-only-repository";

export interface GetPublicConcessionExecutionInfoDocumentDownloadUrlUseCaseInput {
    readonly executionInfoId: string;
}

// The stored document of a published report, for anonymous download. What has
// to hold is that the report is published and the concession it belongs to is
// itself public. Like the notice download, this never renders a missing
// document: generation happens on publish, with a worker and a sweep behind it,
// and an anonymous request must not be able to trigger a render.
export async function getPublicConcessionExecutionInfoDocumentDownloadUrl({
    executionInfoId,
}: GetPublicConcessionExecutionInfoDocumentDownloadUrlUseCaseInput): Promise<
    Result<CreatePresignedDocumentDownloadUrlResult>
> {
    const downloadTarget =
        await concessionExecutionInfoReadOnlyRepository.findPublicDocumentDownloadTargetById(
            executionInfoId,
        );

    if (
        downloadTarget?.exportedDocumentId == null ||
        downloadTarget.isAmendmentWorkingCopy ||
        downloadTarget.concessionPublicationNumber === null ||
        !isPublishedConcessionStatus(downloadTarget.concessionStatus)
    ) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.executionInfo.errors.notFound,
        });
    }

    return await documentService.createPresignedDownloadUrl(
        downloadTarget.exportedDocumentId,
    );
}
