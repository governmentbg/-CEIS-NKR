"use server";

import { revalidatePath } from "next/cache";

import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { getProcedure } from "../../../procedure";
import { createTerminationDecisionUseCase } from "./create-termination-decision";
import {
    type CreateTerminationDecisionFormInput,
    createTerminationDecisionSchema,
} from "./create-termination-decision.validation";

export async function createTerminationDecisionAction(
    input: CreateTerminationDecisionFormInput,
): Promise<Result<{ terminationDecisionId: string }>> {
    const validationResult = validateInput({
        schema: createTerminationDecisionSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const procedure = await getProcedure(validationResult.value.procedureId);
    if (!procedure) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    await procedureAuthorizationService.canManageProcedure(procedure);

    const result = await createTerminationDecisionUseCase(procedure);
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${procedure.concedentOrganizationId}/procedures/${procedure.id}`,
        "layout",
    );

    return result;
}
