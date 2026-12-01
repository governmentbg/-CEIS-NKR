"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { preliminaryControlAuthorizationService } from "../../preliminary-control-authorization-service";
import {
    type PreliminaryControlDocumentContentFormInput,
    preliminaryControlDocumentContentSchema,
} from "../preliminary-control-document-content.validation";
import {
    preliminaryControlPath,
    preliminaryControlsPath,
} from "../preliminary-control-paths";
import { savePreliminaryControlDocumentUseCase } from "./save-preliminary-control-document";

export async function savePreliminaryControlDocumentAction(
    input: PreliminaryControlDocumentContentFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: preliminaryControlDocumentContentSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    await preliminaryControlAuthorizationService.requirePreliminaryControlManageAll();

    const result = await savePreliminaryControlDocumentUseCase(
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
