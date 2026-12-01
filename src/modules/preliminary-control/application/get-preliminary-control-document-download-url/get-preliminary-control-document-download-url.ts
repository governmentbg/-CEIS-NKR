import "server-only";

import { str } from "@/building-blocks/application/localization";
import { uuIdSchema } from "@/building-blocks/application/validation";
import {
    type CreatePresignedDocumentDownloadUrlResult,
    documentService,
} from "@/building-blocks/document";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { preliminaryControlReadOnlyRepository } from "../../infrastructure/preliminary-control-read-only-repository";
import { preliminaryControlAuthorizationService } from "../../preliminary-control-authorization-service";

// The version must belong to the control in the URL and have a PDF, so a
// version id pasted under another control resolves to nothing.
export async function getPreliminaryControlDocumentDownloadUrl(input: {
    readonly controlId: string;
    readonly documentId: string;
}): Promise<Result<CreatePresignedDocumentDownloadUrlResult>> {
    await preliminaryControlAuthorizationService.requirePreliminaryControlManageAll();

    const notFound = failure({
        kind: failureKind.notFound,
        messageKeyword: str.preliminaryControl.errors.notFound,
    });
    if (
        !uuIdSchema.safeParse(input.controlId).success ||
        !uuIdSchema.safeParse(input.documentId).success
    ) {
        return notFound;
    }

    const reference =
        await preliminaryControlReadOnlyRepository.findPdfReference(
            input.controlId,
            input.documentId,
        );
    if (!reference?.documentId) {
        return notFound;
    }

    return documentService.createPresignedDownloadUrl(reference.documentId);
}
