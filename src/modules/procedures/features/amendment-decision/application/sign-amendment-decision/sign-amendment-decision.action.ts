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
import { signAmendmentDecisionUseCase } from "./sign-amendment-decision";
import {
    type SignAmendmentDecisionFormInput,
    signAmendmentDecisionSchema,
} from "./sign-amendment-decision.validation";

export async function signAmendmentDecisionAction(
    input: SignAmendmentDecisionFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: signAmendmentDecisionSchema,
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

    const result = await signAmendmentDecisionUseCase(
        amendmentDecision,
        validationResult.value,
    );
    if (!result.isSuccess) {
        return result;
    }

    const procedurePath = `/concedent/${result.value.concedentOrganizationId}/procedures/${result.value.procedureId}`;

    // Signing changes both the decision screen and the procedure-level state
    // that depends on it, and `revalidatePath` only invalidates the exact path.
    revalidatePath(procedurePath);
    revalidatePath(
        `${procedurePath}/amendment-decision/${amendmentDecision.id}`,
    );

    return success();
}
