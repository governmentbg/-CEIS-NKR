"use server";

import { validateInput } from "@/building-blocks/application/validation";
import type { CreatePresignedDocumentDownloadUrlResult } from "@/building-blocks/document";
import type { Result } from "@/building-blocks/domain/result";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { getConcessionDocumentEntryDownloadUrl } from "./get-concession-document-entry-download-url";
import {
    type GetConcessionDocumentEntryDownloadUrlFormInput,
    getConcessionDocumentEntryDownloadUrlSchema,
} from "./get-concession-document-entry-download-url.validation";

export async function getConcessionDocumentEntryDownloadUrlAction(
    input: GetConcessionDocumentEntryDownloadUrlFormInput,
): Promise<Result<CreatePresignedDocumentDownloadUrlResult>> {
    const validationResult = validateInput({
        schema: getConcessionDocumentEntryDownloadUrlSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    return await getConcessionDocumentEntryDownloadUrl({
        concessionDocumentId: validationResult.value.concessionDocumentId,
        concessionDocumentEntryId:
            validationResult.value.concessionDocumentEntryId,
        authorizeManagement: (concessionId) =>
            concessionAuthorizationService.canManageConcession(concessionId),
    });
}
