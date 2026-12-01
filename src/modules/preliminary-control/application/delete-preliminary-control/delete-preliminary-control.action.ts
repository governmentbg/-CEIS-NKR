"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { preliminaryControlAuthorizationService } from "../../preliminary-control-authorization-service";
import { preliminaryControlsPath } from "../preliminary-control-paths";
import { deletePreliminaryControlUseCase } from "./delete-preliminary-control";
import {
    type DeletePreliminaryControlFormInput,
    deletePreliminaryControlSchema,
} from "./delete-preliminary-control.validation";

export async function deletePreliminaryControlAction(
    input: DeletePreliminaryControlFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: deletePreliminaryControlSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    await preliminaryControlAuthorizationService.requirePreliminaryControlManageAll();

    const result = await deletePreliminaryControlUseCase(
        validationResult.value,
    );
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(preliminaryControlsPath);

    return result;
}
