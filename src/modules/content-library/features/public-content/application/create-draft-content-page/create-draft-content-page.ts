import "server-only";

import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { ContentPage } from "../../domain/content-page";
import { contentPageRepository } from "../../infrastructure/content-page-repository";

export type CreateDraftContentPageResult = {
    readonly pageId: string;
};

export async function createDraftContentPageUseCase(): Promise<
    Result<CreateDraftContentPageResult>
> {
    const contentPageResult = ContentPage.create({ htmlContent: "" });
    if (!contentPageResult.isSuccess) {
        return contentPageResult;
    }
    const contentPage = contentPageResult.value;

    await executeInTransaction(() => contentPageRepository.create(contentPage));

    return success({ pageId: contentPage.id });
}
