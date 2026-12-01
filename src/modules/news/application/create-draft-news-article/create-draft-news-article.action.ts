"use server";

import type { Result } from "@/building-blocks/domain/result";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import {
    type CreateDraftNewsArticleResult,
    createDraftNewsArticleUseCase,
} from "./create-draft-news-article";

const requiredPermission = {
    news: [authorizationPermissions.news.manageAll],
} as const;

export async function createDraftNewsArticleAction(): Promise<
    Result<CreateDraftNewsArticleResult>
> {
    const currentUser =
        await authorizationService.getRequiredCurrentUserContext();

    await authorizationService.requirePermissions({
        permissions: requiredPermission,
    });

    return createDraftNewsArticleUseCase(currentUser.id);
}
