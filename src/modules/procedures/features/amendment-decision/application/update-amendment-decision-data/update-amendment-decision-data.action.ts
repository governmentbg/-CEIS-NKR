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
import { updateAmendmentDecisionDataUseCase } from "./update-amendment-decision-data";
import {
    type UpdateAmendmentDecisionDataFormInput,
    updateAmendmentDecisionDataSchema,
} from "./update-amendment-decision-data.validation";

export async function updateAmendmentDecisionDataAction(
    input: UpdateAmendmentDecisionDataFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: updateAmendmentDecisionDataSchema,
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

    const result = await updateAmendmentDecisionDataUseCase(
        amendmentDecision,
        validationResult.value,
    );
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${result.value.concedentOrganizationId}/procedures/${result.value.procedureId}/amendment-decision/${amendmentDecision.id}`,
    );
    return success();
}
