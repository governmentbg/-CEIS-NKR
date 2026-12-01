"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { publicContentAuthorizationService } from "../../public-content-authorization-service";
import { deletePublicContentItemUseCase } from "./delete-public-content-item";
import {
    type DeletePublicContentItemFormInput,
    deletePublicContentItemSchema,
} from "./delete-public-content-item.validation";

export async function deletePublicContentItemAction(
    input: DeletePublicContentItemFormInput,
): Promise<Result> {
    await publicContentAuthorizationService.requirePublicContentManageAll();

    const validationResult = validateInput({
        schema: deletePublicContentItemSchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const result = await deletePublicContentItemUseCase(validationResult.value);

    if (!result.isSuccess) {
        return result;
    }

    revalidatePath("/admin/public-content");

    return result;
}
