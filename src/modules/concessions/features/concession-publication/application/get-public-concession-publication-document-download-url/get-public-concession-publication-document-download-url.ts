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
import { isInternalOnlyPublicationFormKey } from "@/building-blocks/publication-forms-shared";
import { isPublishedConcessionStatus } from "../../../concession";
import { concessionPublicationReadOnlyRepository } from "../../infrastructure/concession-publication-read-only-repository";

export interface GetPublicConcessionPublicationDocumentDownloadUrlUseCaseInput {
    readonly concessionPublicationId: string;
}

/**
 * The stored notice document of a published concession publication, for
 * anonymous download. Publishing the notice publishes its document, so what
 * still has to hold is that the concession it belongs to is itself public.
 *
 * Unlike the workspace export this never renders a missing document: generation
 * happens on publish, with a worker and a daily sweep behind it, and an
 * anonymous request must not be able to trigger a render. A notice whose
 * document has not landed yet is reported as missing, which is also what the
 * public page renders — the row without a download.
 */
export async function getPublicConcessionPublicationDocumentDownloadUrl({
    concessionPublicationId,
}: GetPublicConcessionPublicationDocumentDownloadUrlUseCaseInput): Promise<
    Result<CreatePresignedDocumentDownloadUrlResult>
> {
    const downloadTarget =
        await concessionPublicationReadOnlyRepository.findPublicDocumentDownloadTargetById(
            concessionPublicationId,
        );

    // An internal-only form is refused before any other check, so the exclusion
    // never depends on whether a stored document happens to exist
    // (docs/adr/0014-zpb-zv-concession-lot-forms.md).
    if (
        !downloadTarget ||
        isInternalOnlyPublicationFormKey(downloadTarget.formKey) ||
        downloadTarget.exportedDocumentId === null ||
        downloadTarget.isAmendmentWorkingCopy ||
        downloadTarget.concessionPublicationNumber === null ||
        !isPublishedConcessionStatus(downloadTarget.concessionStatus)
    ) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    return await documentService.createPresignedDownloadUrl(
        downloadTarget.exportedDocumentId,
    );
}
