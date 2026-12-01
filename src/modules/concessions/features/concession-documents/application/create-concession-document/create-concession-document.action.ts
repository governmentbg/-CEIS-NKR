"use server";

import { revalidatePath } from "next/cache";
import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import { documentService } from "@/building-blocks/document";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { getConcession } from "../../../concession";
import { concessionDocumentsPath } from "../concession-documents-path";
import {
    type CreateConcessionDocumentResult,
    createConcessionDocument,
} from "./create-concession-document";
import {
    type CreateConcessionDocumentFormInput,
    createConcessionDocumentSchema,
} from "./create-concession-document.validation";

export async function createConcessionDocumentAction(
    input: CreateConcessionDocumentFormInput,
): Promise<Result<CreateConcessionDocumentResult>> {
    const validationResult = validateInput({
        schema: createConcessionDocumentSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { concessionId, documentId, type, description } =
        validationResult.value;

    const concession = await getConcession(concessionId);
    if (!concession) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    await concessionAuthorizationService.canManageConcession(concession);

    const documentResult = await documentService.validateForAttach({
        documentId,
        scopeId: concessionId,
    });
    if (!documentResult.isSuccess) {
        return documentResult;
    }

    const result = await createConcessionDocument({
        concession,
        documentId: documentResult.value.id,
        type,
        description,
    });
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(concessionDocumentsPath(concession));
    return result;
}
