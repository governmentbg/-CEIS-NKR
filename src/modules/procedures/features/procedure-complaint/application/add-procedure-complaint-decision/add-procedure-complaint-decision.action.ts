"use server";

import { revalidatePath } from "next/cache";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { addProcedureComplaintDecisionUseCase } from "./add-procedure-complaint-decision";
import {
    type AddProcedureComplaintDecisionFormInput,
    addProcedureComplaintDecisionSchema,
} from "./add-procedure-complaint-decision.validation";

export async function addProcedureComplaintDecisionAction(
    input: AddProcedureComplaintDecisionFormInput,
): Promise<Result<{ decisionId: string }>> {
    const validationResult = validateInput({
        schema: addProcedureComplaintDecisionSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const authorizationResult =
        await procedureAuthorizationService.canManageComplaint(
            validationResult.value.procedureComplaintId,
        );
    if (!authorizationResult.isSuccess) {
        return authorizationResult;
    }

    const { procedureComplaint, procedure } = authorizationResult.value;

    const result = await addProcedureComplaintDecisionUseCase(
        procedureComplaint,
        procedure,
        validationResult.value,
    );
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${procedure.concedentOrganizationId}/procedures/${procedure.id}/complaints`,
        "layout",
    );
    return result;
}
