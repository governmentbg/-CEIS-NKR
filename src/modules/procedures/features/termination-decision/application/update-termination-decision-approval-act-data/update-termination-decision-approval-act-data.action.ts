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
import { updateTerminationDecisionApprovalActDataUseCase } from "./update-termination-decision-approval-act-data";
import {
    type UpdateTerminationDecisionApprovalActDataFormInput,
    updateTerminationDecisionApprovalActDataSchema,
} from "./update-termination-decision-approval-act-data.validation";

export async function updateTerminationDecisionApprovalActDataAction(
    input: UpdateTerminationDecisionApprovalActDataFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: updateTerminationDecisionApprovalActDataSchema,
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

    const result = await updateTerminationDecisionApprovalActDataUseCase(
        terminationDecision,
        validationResult.value,
    );
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${result.value.concedentOrganizationId}/procedures/${result.value.procedureId}/termination-decision`,
    );

    return success();
}
