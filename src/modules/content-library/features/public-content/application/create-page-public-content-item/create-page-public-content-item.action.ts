"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { publicContentAuthorizationService } from "../../public-content-authorization-service";
import { createPagePublicContentItemUseCase } from "./create-page-public-content-item";
import {
    type CreatePagePublicContentItemFormInput,
    createPagePublicContentItemSchema,
} from "./create-page-public-content-item.validation";

export async function createPagePublicContentItemAction(
    input: CreatePagePublicContentItemFormInput,
): Promise<Result> {
    await publicContentAuthorizationService.requirePublicContentManageAll();

    const validationResult = validateInput({
        schema: createPagePublicContentItemSchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const result = await createPagePublicContentItemUseCase(
        validationResult.value,
    );

    if (!result.isSuccess) {
        return result;
    }

    revalidatePath("/admin/public-content");
    redirect("/admin/public-content");
}
