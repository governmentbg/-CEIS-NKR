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
import { concessionaireSelectionDecisionRepository } from "../../infrastructure/concessionaire-selection-decision-repository";
import { generateConcessionaireSelectionDecisionDocumentUseCase } from "./generate-concessionaire-selection-decision-document";
import {
    type GenerateConcessionaireSelectionDecisionDocumentFormInput,
    generateConcessionaireSelectionDecisionDocumentSchema,
} from "./generate-concessionaire-selection-decision-document.validation";

export type GenerateConcessionaireSelectionDecisionDocumentActionResult = {
    readonly concessionaireSelectionDecisionDocumentId: string;
    readonly documentId: string;
};

export async function generateConcessionaireSelectionDecisionDocumentAction(
    input: GenerateConcessionaireSelectionDecisionDocumentFormInput,
): Promise<
    Result<GenerateConcessionaireSelectionDecisionDocumentActionResult>
> {
    const validationResult = validateInput({
        schema: generateConcessionaireSelectionDecisionDocumentSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const decision = await concessionaireSelectionDecisionRepository.findById(
        validationResult.value.concessionaireSelectionDecisionId,
    );
    if (!decision) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    await procedureAuthorizationService.canManageConcessionaireSelectionDecision(
        decision,
    );

    const result =
        await generateConcessionaireSelectionDecisionDocumentUseCase(decision);
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${result.value.concedentOrganizationId}/procedures/${result.value.procedureId}/concessionaire-selection-decision/${decision.id}`,
    );

    return success({
        concessionaireSelectionDecisionDocumentId:
            result.value.concessionaireSelectionDecisionDocumentId,
        documentId: result.value.documentId,
    });
}
