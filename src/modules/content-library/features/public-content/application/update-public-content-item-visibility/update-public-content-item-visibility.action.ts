"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { publicContentAuthorizationService } from "../../public-content-authorization-service";
import { updatePublicContentItemVisibilityUseCase } from "./update-public-content-item-visibility";
import {
    type UpdatePublicContentItemVisibilityFormInput,
    updatePublicContentItemVisibilitySchema,
} from "./update-public-content-item-visibility.validation";

export async function updatePublicContentItemVisibilityAction(
    input: UpdatePublicContentItemVisibilityFormInput,
): Promise<Result> {
    await publicContentAuthorizationService.requirePublicContentManageAll();

    const validationResult = validateInput({
        schema: updatePublicContentItemVisibilitySchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const result = await updatePublicContentItemVisibilityUseCase(
        validationResult.value,
    );

    if (!result.isSuccess) {
        return result;
    }

    revalidatePath("/admin/public-content");

    return result;
}
