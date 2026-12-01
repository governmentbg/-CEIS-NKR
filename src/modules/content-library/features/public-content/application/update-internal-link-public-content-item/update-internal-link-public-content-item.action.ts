"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { publicContentAuthorizationService } from "../../public-content-authorization-service";
import { updateInternalLinkPublicContentItemUseCase } from "./update-internal-link-public-content-item";
import {
    type UpdateInternalLinkPublicContentItemFormInput,
    updateInternalLinkPublicContentItemSchema,
} from "./update-internal-link-public-content-item.validation";

export async function updateInternalLinkPublicContentItemAction(
    input: UpdateInternalLinkPublicContentItemFormInput,
): Promise<Result> {
    await publicContentAuthorizationService.requirePublicContentManageAll();

    const validationResult = validateInput({
        schema: updateInternalLinkPublicContentItemSchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const result = await updateInternalLinkPublicContentItemUseCase(
        validationResult.value,
    );

    if (!result.isSuccess) {
        return result;
    }

    revalidatePath("/admin/public-content");
    redirect("/admin/public-content");
}
