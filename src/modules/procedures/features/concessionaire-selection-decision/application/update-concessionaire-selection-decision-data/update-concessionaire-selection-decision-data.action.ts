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
import { updateConcessionaireSelectionDecisionDataUseCase } from "./update-concessionaire-selection-decision-data";
import {
    type UpdateConcessionaireSelectionDecisionDataFormInput,
    updateConcessionaireSelectionDecisionDataTargetSchema,
    updateFirstRankedSelectionDecisionDataSchema,
    updateSecondRankedSelectionDecisionDataSchema,
} from "./update-concessionaire-selection-decision-data.validation";

export async function updateConcessionaireSelectionDecisionDataAction(
    input: UpdateConcessionaireSelectionDecisionDataFormInput,
): Promise<Result> {
    // The two kinds carry different field sets, so the decision is resolved
    // first and its persisted kind picks the schema the rest of the input is
    // validated against.
    const targetResult = validateInput({
        schema: updateConcessionaireSelectionDecisionDataTargetSchema,
        input,
    });
    if (!targetResult.isSuccess) {
        return targetResult;
    }

    const decision = await concessionaireSelectionDecisionRepository.findById(
        targetResult.value.concessionaireSelectionDecisionId,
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

    const validationResult = decision.isSecondRanked
        ? validateInput({
              schema: updateSecondRankedSelectionDecisionDataSchema,
              input,
          })
        : validateInput({
              schema: updateFirstRankedSelectionDecisionDataSchema,
              input,
          });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const result = await updateConcessionaireSelectionDecisionDataUseCase(
        decision,
        validationResult.value,
    );
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${result.value.concedentOrganizationId}/procedures/${result.value.procedureId}/concessionaire-selection-decision/${decision.id}`,
    );

    return success();
}
