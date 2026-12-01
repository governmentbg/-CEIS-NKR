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
import { openingDecisionRepository } from "../../infrastructure/opening-decision-repository";
import { updateOpeningDecisionApprovalActDataUseCase } from "./update-opening-decision-approval-act-data";
import {
    type UpdateOpeningDecisionApprovalActDataFormInput,
    updateOpeningDecisionApprovalActDataSchema,
} from "./update-opening-decision-approval-act-data.validation";

export async function updateOpeningDecisionApprovalActDataAction(
    input: UpdateOpeningDecisionApprovalActDataFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: updateOpeningDecisionApprovalActDataSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const openingDecision = await openingDecisionRepository.findById(
        validationResult.value.openingDecisionId,
    );
    if (!openingDecision) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    await procedureAuthorizationService.canManageOpeningDecision(
        openingDecision,
    );

    const result = await updateOpeningDecisionApprovalActDataUseCase(
        openingDecision,
        validationResult.value,
    );
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${result.value.concedentOrganizationId}/procedures/${result.value.procedureId}/opening-decision`,
    );
    return success();
}
