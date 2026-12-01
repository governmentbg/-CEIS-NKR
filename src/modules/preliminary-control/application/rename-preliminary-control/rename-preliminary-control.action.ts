"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { preliminaryControlAuthorizationService } from "../../preliminary-control-authorization-service";
import {
    preliminaryControlPath,
    preliminaryControlsPath,
} from "../preliminary-control-paths";
import { renamePreliminaryControlUseCase } from "./rename-preliminary-control";
import {
    type RenamePreliminaryControlFormInput,
    renamePreliminaryControlSchema,
} from "./rename-preliminary-control.validation";

export async function renamePreliminaryControlAction(
    input: RenamePreliminaryControlFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: renamePreliminaryControlSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    await preliminaryControlAuthorizationService.requirePreliminaryControlManageAll();

    const result = await renamePreliminaryControlUseCase(
        validationResult.value,
    );
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(preliminaryControlsPath);
    revalidatePath(
        preliminaryControlPath(validationResult.value.controlId),
        "layout",
    );

    return result;
}
