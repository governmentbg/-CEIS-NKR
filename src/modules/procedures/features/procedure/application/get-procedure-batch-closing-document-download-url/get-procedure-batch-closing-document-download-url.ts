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
import { getProcedureBatchView } from "../get-procedure-batch-view/get-procedure-batch-view";

// The workspace download of the closing document, open or closed: only whoever
// manages the file may use it, which the batch view enforces by the file's
// concedent. The organization in the URL must be that concedent too, so a link
// pasted under another organization's workspace resolves to nothing. Once the
// file is closed the document is also public, through
// getPublicProcedureBatchClosingDocumentDownloadUrl.
export async function getProcedureBatchClosingDocumentDownloadUrl(input: {
    readonly organizationId: string;
    readonly procedureId: string;
}): Promise<Result<CreatePresignedDocumentDownloadUrlResult>> {
    const batch = await getProcedureBatchView(input.procedureId);

    if (
        batch?.concedentOrganizationId !== input.organizationId ||
        batch.closingDocument === null
    ) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    return await documentService.createPresignedDownloadUrl(
        batch.closingDocument.id,
    );
}
