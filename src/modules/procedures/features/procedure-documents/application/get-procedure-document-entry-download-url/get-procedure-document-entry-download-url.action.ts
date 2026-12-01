"use server";

import { validateInput } from "@/building-blocks/application/validation";
import type { CreatePresignedDocumentDownloadUrlResult } from "@/building-blocks/document";
import type { Result } from "@/building-blocks/domain/result";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { getProcedureDocumentEntryDownloadUrl } from "./get-procedure-document-entry-download-url";
import {
    type GetProcedureDocumentEntryDownloadUrlFormInput,
    getProcedureDocumentEntryDownloadUrlSchema,
} from "./get-procedure-document-entry-download-url.validation";

export async function getProcedureDocumentEntryDownloadUrlAction(
    input: GetProcedureDocumentEntryDownloadUrlFormInput,
): Promise<Result<CreatePresignedDocumentDownloadUrlResult>> {
    const validationResult = validateInput({
        schema: getProcedureDocumentEntryDownloadUrlSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    return await getProcedureDocumentEntryDownloadUrl({
        procedureDocumentId: validationResult.value.procedureDocumentId,
        procedureDocumentEntryId:
            validationResult.value.procedureDocumentEntryId,
        authorizeManagement: (procedureId) =>
            procedureAuthorizationService.canManageProcedure(procedureId),
    });
}
