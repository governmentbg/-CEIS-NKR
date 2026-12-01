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
import { amendmentDecisionRepository } from "../../infrastructure/amendment-decision-repository";
import { generateAmendmentDecisionDocumentUseCase } from "./generate-amendment-decision-document";
import {
    type GenerateAmendmentDecisionDocumentFormInput,
    generateAmendmentDecisionDocumentSchema,
} from "./generate-amendment-decision-document.validation";

export type GenerateAmendmentDecisionDocumentActionResult = {
    readonly amendmentDecisionDocumentId: string;
    readonly documentId: string;
};

export async function generateAmendmentDecisionDocumentAction(
    input: GenerateAmendmentDecisionDocumentFormInput,
): Promise<Result<GenerateAmendmentDecisionDocumentActionResult>> {
    const validationResult = validateInput({
        schema: generateAmendmentDecisionDocumentSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const amendmentDecision = await amendmentDecisionRepository.findById(
        validationResult.value.amendmentDecisionId,
    );
    if (!amendmentDecision) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    await procedureAuthorizationService.canManageAmendmentDecision(
        amendmentDecision,
    );

    const result =
        await generateAmendmentDecisionDocumentUseCase(amendmentDecision);
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${result.value.concedentOrganizationId}/procedures/${result.value.procedureId}/amendment-decision/${amendmentDecision.id}`,
    );

    return success({
        amendmentDecisionDocumentId: result.value.amendmentDecisionDocumentId,
        documentId: result.value.documentId,
    });
}
