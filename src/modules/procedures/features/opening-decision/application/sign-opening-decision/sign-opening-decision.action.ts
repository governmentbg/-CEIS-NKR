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
import { signOpeningDecisionUseCase } from "./sign-opening-decision";
import {
    type SignOpeningDecisionFormInput,
    signOpeningDecisionSchema,
} from "./sign-opening-decision.validation";

export async function signOpeningDecisionAction(
    input: SignOpeningDecisionFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: signOpeningDecisionSchema,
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

    const result = await signOpeningDecisionUseCase(
        openingDecision,
        validationResult.value,
    );
    if (!result.isSuccess) {
        return result;
    }

    const procedurePath = `/concedent/${result.value.concedentOrganizationId}/procedures/${result.value.procedureId}`;

    // Signing changes both the decision screen and the procedure-level state
    // that depends on it, and `revalidatePath` only invalidates the exact path.
    revalidatePath(procedurePath);
    revalidatePath(`${procedurePath}/opening-decision`);

    return success();
}
