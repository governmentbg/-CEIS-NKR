"use server";

import { validateInput } from "@/building-blocks/application/validation";
import type { CreatePresignedDocumentDownloadUrlResult } from "@/building-blocks/document";
import type { Result } from "@/building-blocks/domain/result";
import { getConcessionTerminationInfoDocumentDownloadUrl } from "./get-concession-termination-info-document-download-url";
import {
    type GetConcessionTerminationInfoDocumentDownloadUrlInput,
    getConcessionTerminationInfoDocumentDownloadUrlSchema,
} from "./get-concession-termination-info-document-download-url.validation";

export async function getConcessionTerminationInfoDocumentDownloadUrlAction(
    input: GetConcessionTerminationInfoDocumentDownloadUrlInput,
): Promise<Result<CreatePresignedDocumentDownloadUrlResult>> {
    const validationResult = validateInput({
        schema: getConcessionTerminationInfoDocumentDownloadUrlSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    return await getConcessionTerminationInfoDocumentDownloadUrl(
        validationResult.value.terminationInfoDocumentId,
    );
}
