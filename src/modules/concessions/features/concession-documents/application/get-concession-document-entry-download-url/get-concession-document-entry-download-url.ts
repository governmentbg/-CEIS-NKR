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
import { ConcessionDocumentStatus } from "../../domain/concession-document-status";
import { concessionDocumentReadOnlyRepository } from "../../infrastructure/concession-document-read-only-repository";

export interface GetConcessionDocumentEntryDownloadUrlUseCaseInput {
    readonly concessionDocumentId: string;
    readonly concessionDocumentEntryId: string;
    readonly authorizeManagement: (concessionId: string) => Promise<void>;
}

export async function getConcessionDocumentEntryDownloadUrl({
    concessionDocumentId,
    concessionDocumentEntryId,
    authorizeManagement,
}: GetConcessionDocumentEntryDownloadUrlUseCaseInput): Promise<
    Result<CreatePresignedDocumentDownloadUrlResult>
> {
    const downloadTarget =
        await concessionDocumentReadOnlyRepository.findEntryDownloadTargetById(
            concessionDocumentEntryId,
        );

    if (
        downloadTarget?.concessionDocumentId !== concessionDocumentId ||
        downloadTarget.documentStatus === ConcessionDocumentStatus.Deleted
    ) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.documentNotFound,
        });
    }

    // The status check is what keeps an amendment working copy out: starting an
    // amendment clones the original's documents with `isPublic` preserved and
    // copies its publicationNumber, so the two public flags alone would let a
    // draft amendment's documents be downloaded anonymously. A working copy is
    // only ever DRAFT or PENDING_PUBLICATION — `open()` refuses an amendment —
    // so the status is the discriminator. The minted Lot ID is required on top
    // of it, so this path states the same visibility rule as the public detail
    // page rather than a weaker one.
    const isAnonymouslyDownloadable =
        downloadTarget.documentIsPublic &&
        downloadTarget.entryIsPublic &&
        downloadTarget.concessionPublicationNumber !== null &&
        isPublishedConcessionStatus(downloadTarget.concessionStatus);

    if (!isAnonymouslyDownloadable) {
        await authorizeManagement(downloadTarget.concessionId);
    }

    return await documentService.createPresignedDownloadUrl(
        downloadTarget.documentId,
    );
}
