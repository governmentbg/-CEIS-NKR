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
import { ProcedureBatchStatus } from "../../domain/procedure-batch-status";
import { procedureBatchReadOnlyRepository } from "../../infrastructure/procedure-batch-read-only-repository";
import type { GetPublicProcedureBatchClosingDocumentDownloadUrlInput } from "./get-public-procedure-batch-closing-document-download-url.validation";

/**
 * The closing document of a registry file, for anonymous download. Closing the
 * file is the act that publishes the document, so the file's status is the
 * visibility flag: while the file is open the document can still be replaced
 * and stays behind the private workspace download. The file's procedures need
 * no check of their own — a file is closed only once every procedure in it has
 * ended, and an ended procedure is public. A file the rule does not admit is
 * reported as missing rather than forbidden, so an anonymous caller learns
 * nothing about it.
 */
export async function getPublicProcedureBatchClosingDocumentDownloadUrl({
    procedureBatchId,
}: GetPublicProcedureBatchClosingDocumentDownloadUrlInput): Promise<
    Result<CreatePresignedDocumentDownloadUrlResult>
> {
    const downloadTarget =
        await procedureBatchReadOnlyRepository.findPublicDownloadTargetById(
            procedureBatchId,
        );

    if (
        downloadTarget?.status !== ProcedureBatchStatus.Closed ||
        downloadTarget.closingDocumentId === null
    ) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.batchNotFound,
        });
    }

    return await documentService.createPresignedDownloadUrl(
        downloadTarget.closingDocumentId,
    );
}
