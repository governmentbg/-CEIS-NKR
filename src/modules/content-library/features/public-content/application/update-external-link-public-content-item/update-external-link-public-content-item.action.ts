"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { publicContentAuthorizationService } from "../../public-content-authorization-service";
import { updateExternalLinkPublicContentItemUseCase } from "./update-external-link-public-content-item";
import {
    type UpdateExternalLinkPublicContentItemFormInput,
    updateExternalLinkPublicContentItemSchema,
} from "./update-external-link-public-content-item.validation";

export async function updateExternalLinkPublicContentItemAction(
    input: UpdateExternalLinkPublicContentItemFormInput,
): Promise<Result> {
    await publicContentAuthorizationService.requirePublicContentManageAll();

    const validationResult = validateInput({
        schema: updateExternalLinkPublicContentItemSchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const result = await updateExternalLinkPublicContentItemUseCase(
        validationResult.value,
    );

    if (!result.isSuccess) {
        return result;
    }

    revalidatePath("/admin/public-content");
    redirect("/admin/public-content");
}
