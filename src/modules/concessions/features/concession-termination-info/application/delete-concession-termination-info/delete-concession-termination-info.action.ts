"use server";

import { revalidatePath } from "next/cache";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { terminationInfoPath } from "../termination-info-path";
import { deleteConcessionTerminationInfo } from "./delete-concession-termination-info";
import {
    type DeleteConcessionTerminationInfoInput,
    deleteConcessionTerminationInfoSchema,
} from "./delete-concession-termination-info.validation";

export async function deleteConcessionTerminationInfoAction(
    input: DeleteConcessionTerminationInfoInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: deleteConcessionTerminationInfoSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const authorized =
        await concessionAuthorizationService.canManageConcessionTerminationInfo(
            { terminationInfoId: validationResult.value.terminationInfoId },
        );
    if (!authorized.isSuccess) {
        return authorized;
    }

    const { terminationInfo, concession } = authorized.value;

    const result = await deleteConcessionTerminationInfo(terminationInfo);
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(terminationInfoPath(concession));

    return result;
}
