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
import { getProcedure } from "../../../procedure";
import { terminationDecisionRepository } from "../../infrastructure/termination-decision-repository";
import { deleteTerminationDecisionUseCase } from "./delete-termination-decision";
import {
    type DeleteTerminationDecisionFormInput,
    deleteTerminationDecisionSchema,
} from "./delete-termination-decision.validation";

export async function deleteTerminationDecisionAction(
    input: DeleteTerminationDecisionFormInput,
): Promise<Result<{ procedureId: string; concedentOrganizationId: string }>> {
    const validationResult = validateInput({
        schema: deleteTerminationDecisionSchema,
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

    const procedure = await getProcedure(terminationDecision.procedureId);
    if (!procedure) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const result = await deleteTerminationDecisionUseCase(terminationDecision);
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${procedure.concedentOrganizationId}/procedures/${procedure.id}`,
        "layout",
    );

    return success({
        procedureId: procedure.id,
        concedentOrganizationId: procedure.concedentOrganizationId,
    });
}
