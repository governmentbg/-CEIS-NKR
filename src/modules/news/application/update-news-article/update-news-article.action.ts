"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { updateNewsArticleUseCase } from "./update-news-article";
import {
    type UpdateNewsArticleFormInput,
    updateNewsArticleSchema,
} from "./update-news-article.validation";

const requiredPermission = {
    news: [authorizationPermissions.news.manageAll],
} as const;

export async function updateNewsArticleAction(
    input: UpdateNewsArticleFormInput,
): Promise<Result> {
    const currentUser =
        await authorizationService.getRequiredCurrentUserContext();

    await authorizationService.requirePermissions({
        permissions: requiredPermission,
    });

    const validationResult = validateInput({
        schema: updateNewsArticleSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { id, title, htmlContent, isPublic, thumbnailImageId } =
        validationResult.value;

    const result = await updateNewsArticleUseCase({
        id,
        title,
        htmlContent,
        isPublic,
        thumbnailImageId,
        actorUserId: currentUser.id,
    });
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath("/admin/news");
    return result;
}
