"use server";

import { revalidatePath } from "next/cache";

import { validateInput } from "@/building-blocks/application/validation";
import { type Result, success } from "@/building-blocks/domain/result";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { deleteProcedureComplaintUseCase } from "./delete-procedure-complaint";
import {
    type DeleteProcedureComplaintFormInput,
    deleteProcedureComplaintSchema,
} from "./delete-procedure-complaint.validation";

export async function deleteProcedureComplaintAction(
    input: DeleteProcedureComplaintFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: deleteProcedureComplaintSchema,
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

    const result = await deleteProcedureComplaintUseCase(procedureComplaint);
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${procedure.concedentOrganizationId}/procedures/${procedure.id}/complaints`,
    );
    return success();
}
