"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { completeNewsArticleDraftUseCase } from "./complete-news-article-draft";
import {
    type CompleteNewsArticleDraftFormInput,
    completeNewsArticleDraftSchema,
} from "./complete-news-article-draft.validation";

const requiredPermission = {
    news: [authorizationPermissions.news.manageAll],
} as const;

export async function completeNewsArticleDraftAction(
    input: CompleteNewsArticleDraftFormInput,
): Promise<Result> {
    const currentUser =
        await authorizationService.getRequiredCurrentUserContext();

    await authorizationService.requirePermissions({
        permissions: requiredPermission,
    });

    const validationResult = validateInput({
        schema: completeNewsArticleDraftSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { id, title, htmlContent, isPublic, thumbnailImageId } =
        validationResult.value;

    const result = await completeNewsArticleDraftUseCase({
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
