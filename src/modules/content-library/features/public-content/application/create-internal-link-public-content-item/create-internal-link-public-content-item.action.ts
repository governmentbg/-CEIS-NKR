"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { publicContentAuthorizationService } from "../../public-content-authorization-service";
import { createInternalLinkPublicContentItemUseCase } from "./create-internal-link-public-content-item";
import {
    type CreateInternalLinkPublicContentItemFormInput,
    createInternalLinkPublicContentItemSchema,
} from "./create-internal-link-public-content-item.validation";

export async function createInternalLinkPublicContentItemAction(
    input: CreateInternalLinkPublicContentItemFormInput,
): Promise<Result> {
    await publicContentAuthorizationService.requirePublicContentManageAll();

    const validationResult = validateInput({
        schema: createInternalLinkPublicContentItemSchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const result = await createInternalLinkPublicContentItemUseCase(
        validationResult.value,
    );

    if (!result.isSuccess) {
        return result;
    }

    revalidatePath("/admin/public-content");
    redirect("/admin/public-content");
}
