"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { publicContentAuthorizationService } from "../../public-content-authorization-service";
import { updatePagePublicContentItemUseCase } from "./update-page-public-content-item";
import {
    type UpdatePagePublicContentItemFormInput,
    updatePagePublicContentItemSchema,
} from "./update-page-public-content-item.validation";

export async function updatePagePublicContentItemAction(
    input: UpdatePagePublicContentItemFormInput,
): Promise<Result> {
    await publicContentAuthorizationService.requirePublicContentManageAll();

    const validationResult = validateInput({
        schema: updatePagePublicContentItemSchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const result = await updatePagePublicContentItemUseCase(
        validationResult.value,
    );

    if (!result.isSuccess) {
        return result;
    }

    revalidatePath("/admin/public-content");
    redirect("/admin/public-content");
}
