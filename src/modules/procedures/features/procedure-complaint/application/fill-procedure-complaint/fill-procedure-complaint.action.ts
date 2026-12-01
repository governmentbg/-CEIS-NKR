"use server";

import { revalidatePath } from "next/cache";

import { validateInput } from "@/building-blocks/application/validation";
import { type Result, success } from "@/building-blocks/domain/result";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { fillProcedureComplaintUseCase } from "./fill-procedure-complaint";
import {
    type FillProcedureComplaintFormInput,
    fillProcedureComplaintSchema,
} from "./fill-procedure-complaint.validation";

export async function fillProcedureComplaintAction(
    input: FillProcedureComplaintFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: fillProcedureComplaintSchema,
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

    const result = await fillProcedureComplaintUseCase(
        procedureComplaint,
        procedure,
        validationResult.value,
    );
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${procedure.concedentOrganizationId}/procedures/${procedure.id}/complaints`,
    );
    return success();
}
