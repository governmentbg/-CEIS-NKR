"use server";

import { revalidatePath } from "next/cache";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { deleteConcessionExecutionInfo } from "./delete-concession-execution-info";
import {
    type DeleteConcessionExecutionInfoInput,
    deleteConcessionExecutionInfoSchema,
} from "./delete-concession-execution-info.validation";

export async function deleteConcessionExecutionInfoAction(
    input: DeleteConcessionExecutionInfoInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: deleteConcessionExecutionInfoSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const authorized =
        await concessionAuthorizationService.canManageConcessionExecutionInfo({
            executionInfoId: validationResult.value.executionInfoId,
        });
    if (!authorized.isSuccess) {
        return authorized;
    }

    const { executionInfo, concession } = authorized.value;

    const result = await deleteConcessionExecutionInfo(executionInfo);
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${concession.concedentOrganizationId}/concessions/${concession.id}`,
        "layout",
    );
    return result;
}
