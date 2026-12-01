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
import { signTerminationDecisionUseCase } from "./sign-termination-decision";
import {
    type SignTerminationDecisionFormInput,
    signTerminationDecisionSchema,
} from "./sign-termination-decision.validation";

export async function signTerminationDecisionAction(
    input: SignTerminationDecisionFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: signTerminationDecisionSchema,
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

    const result = await signTerminationDecisionUseCase(
        terminationDecision,
        validationResult.value,
    );
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${result.value.concedentOrganizationId}/procedures/${result.value.procedureId}`,
        "layout",
    );

    return success();
}
