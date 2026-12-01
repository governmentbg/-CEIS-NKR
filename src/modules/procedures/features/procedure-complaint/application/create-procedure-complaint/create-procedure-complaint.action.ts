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
import { createProcedureComplaintUseCase } from "./create-procedure-complaint";
import {
    type CreateProcedureComplaintFormInput,
    createProcedureComplaintSchema,
} from "./create-procedure-complaint.validation";

export async function createProcedureComplaintAction(
    input: CreateProcedureComplaintFormInput,
): Promise<Result<{ procedureComplaintId: string }>> {
    const validationResult = validateInput({
        schema: createProcedureComplaintSchema,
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

    // There is no complaint yet, so this is the one complaint action that
    // authorizes on the procedure it is being created for.
    await procedureAuthorizationService.canManageProcedure(procedure);

    const result = await createProcedureComplaintUseCase(procedure);
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${procedure.concedentOrganizationId}/procedures/${procedure.id}/complaints`,
    );
    return result;
}
