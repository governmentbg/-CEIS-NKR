"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { deleteNewsArticleUseCase } from "./delete-news-article";
import {
    type DeleteNewsArticleFormInput,
    deleteNewsArticleSchema,
} from "./delete-news-article.validation";

const requiredPermission = {
    news: [authorizationPermissions.news.manageAll],
} as const;

export async function deleteNewsArticleAction(
    input: DeleteNewsArticleFormInput,
): Promise<Result> {
    await authorizationService.requirePermissions({
        permissions: requiredPermission,
    });

    const validationResult = validateInput({
        schema: deleteNewsArticleSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const result = await deleteNewsArticleUseCase(validationResult.value);
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath("/admin/news");
    return result;
}
