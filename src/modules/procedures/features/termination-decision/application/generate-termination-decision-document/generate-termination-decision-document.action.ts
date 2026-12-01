"use server";

import { revalidatePath } from "next/cache";

import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { terminationDecisionRepository } from "../../infrastructure/termination-decision-repository";
import { generateTerminationDecisionDocumentUseCase } from "./generate-termination-decision-document";
import {
    type GenerateTerminationDecisionDocumentFormInput,
    generateTerminationDecisionDocumentSchema,
} from "./generate-termination-decision-document.validation";

export type GenerateTerminationDecisionDocumentActionResult = {
    readonly terminationDecisionDocumentId: string;
    readonly documentId: string;
};

export async function generateTerminationDecisionDocumentAction(
    input: GenerateTerminationDecisionDocumentFormInput,
): Promise<Result<GenerateTerminationDecisionDocumentActionResult>> {
    const validationResult = validateInput({
        schema: generateTerminationDecisionDocumentSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const terminationDecision = await terminationDecisionRepository.findById(
        validationResult.value.terminationDecisionId,
    );
    if (!terminationDecision) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.terminationDecisionNotFound,
        });
    }

    await procedureAuthorizationService.canManageTerminationDecision(
        terminationDecision,
    );

    const result = await generateTerminationDecisionDocumentUseCase(
        terminationDecision,
        validationResult.value.type,
    );
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${result.value.concedentOrganizationId}/procedures/${result.value.procedureId}/termination-decision`,
    );

    return success({
        terminationDecisionDocumentId:
            result.value.terminationDecisionDocumentId,
        documentId: result.value.documentId,
    });
}
