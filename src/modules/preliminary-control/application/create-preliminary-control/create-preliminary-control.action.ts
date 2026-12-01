"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { preliminaryControlAuthorizationService } from "../../preliminary-control-authorization-service";
import { preliminaryControlsPath } from "../preliminary-control-paths";
import { createPreliminaryControlUseCase } from "./create-preliminary-control";
import {
    type CreatePreliminaryControlFormInput,
    createPreliminaryControlSchema,
} from "./create-preliminary-control.validation";

export async function createPreliminaryControlAction(
    input: CreatePreliminaryControlFormInput,
): Promise<Result<{ readonly controlId: string }>> {
    const validationResult = validateInput({
        schema: createPreliminaryControlSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    await preliminaryControlAuthorizationService.requirePreliminaryControlManageAll();

    const result = await createPreliminaryControlUseCase(
        validationResult.value,
    );
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(preliminaryControlsPath);

    return result;
}
