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
import { isPublishedProcedureStatus } from "../../../procedure";
import { isPublicProcedureComplaintStatus } from "../../domain/procedure-complaint-status";
import {
    type PublicComplaintDocumentDownloadTarget,
    procedureComplaintReadOnlyRepository,
} from "../../infrastructure/procedure-complaint-read-only-repository";
import type { GetPublicComplaintDocumentDownloadUrlInput } from "./get-public-complaint-document-download-url.validation";

/**
 * The complaint PDF behind a public registry file, for anonymous download.
 * Publishing the complaint is the act that makes the file public, so the
 * complaint's status is the visibility flag; what still has to hold is that the
 * procedure it belongs to is itself public. The accompanying documents never
 * qualify.
 */
export async function getPublicComplaintDocumentDownloadUrl({
    procedureComplaintId,
}: GetPublicComplaintDocumentDownloadUrlInput): Promise<
    Result<CreatePresignedDocumentDownloadUrlResult>
> {
    return await createPublicComplaintDocumentDownloadUrl(
        await procedureComplaintReadOnlyRepository.findPublicDownloadTargetById(
            procedureComplaintId,
        ),
    );
}

/**
 * The one visibility rule for every public complaint file — the complaint PDF,
 * a decision and a ruling. A file the rule does not admit is reported as
 * missing rather than forbidden, so an anonymous caller learns nothing about it.
 */
export async function createPublicComplaintDocumentDownloadUrl(
    downloadTarget: PublicComplaintDocumentDownloadTarget | null,
): Promise<Result<CreatePresignedDocumentDownloadUrlResult>> {
    if (
        downloadTarget?.documentId == null ||
        !isPublicProcedureComplaintStatus(downloadTarget.status) ||
        downloadTarget.isAmendmentWorkingCopy ||
        !isPublishedProcedureStatus(downloadTarget.procedureStatus)
    ) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    return await documentService.createPresignedDownloadUrl(
        downloadTarget.documentId,
    );
}
