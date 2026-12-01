"use server";

import { revalidatePath } from "next/cache";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { publishProcedureComplaintUseCase } from "./publish-procedure-complaint";
import {
    type PublishProcedureComplaintFormInput,
    publishProcedureComplaintSchema,
} from "./publish-procedure-complaint.validation";

export async function publishProcedureComplaintAction(
    input: PublishProcedureComplaintFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: publishProcedureComplaintSchema,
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

    const result = await publishProcedureComplaintUseCase(
        procedureComplaint,
        procedure,
        validationResult.value,
    );
    if (!result.isSuccess) {
        return result;
    }

    // "layout" because the complaint's tabs and the step navigation's
    // complaints marker both read the complaint's status.
    revalidatePath(
        `/concedent/${procedure.concedentOrganizationId}/procedures/${procedure.id}`,
        "layout",
    );
    return result;
}
