"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { changeNewsArticleVisibilityUseCase } from "./change-news-article-visibility";
import {
    type ChangeNewsArticleVisibilityInput,
    changeNewsArticleVisibilitySchema,
} from "./change-news-article-visibility.validation";

const requiredPermission = {
    news: [authorizationPermissions.news.manageAll],
} as const;

export async function changeNewsArticleVisibilityAction(
    input: ChangeNewsArticleVisibilityInput,
): Promise<Result> {
    const currentUser =
        await authorizationService.getRequiredCurrentUserContext();

    await authorizationService.requirePermissions({
        permissions: requiredPermission,
    });

    const validationResult = validateInput({
        schema: changeNewsArticleVisibilitySchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const result = await changeNewsArticleVisibilityUseCase({
        ...validationResult.value,
        actorUserId: currentUser.id,
    });
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath("/admin/news");
    return result;
}
