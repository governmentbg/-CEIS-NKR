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
import { signConcessionaireSelectionDecisionUseCase } from "./sign-concessionaire-selection-decision";
import {
    type SignConcessionaireSelectionDecisionFormInput,
    signConcessionaireSelectionDecisionSchema,
} from "./sign-concessionaire-selection-decision.validation";

export async function signConcessionaireSelectionDecisionAction(
    input: SignConcessionaireSelectionDecisionFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: signConcessionaireSelectionDecisionSchema,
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

    const result = await signConcessionaireSelectionDecisionUseCase(
        decision,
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
        `${procedurePath}/concessionaire-selection-decision/${decision.id}`,
    );

    return success();
}
