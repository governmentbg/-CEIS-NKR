"use server";

import type { Result } from "@/building-blocks/domain/result";
import { publicContentAuthorizationService } from "../../public-content-authorization-service";
import {
    type CreateDraftContentPageResult,
    createDraftContentPageUseCase,
} from "./create-draft-content-page";

export async function createDraftContentPageAction(): Promise<
    Result<CreateDraftContentPageResult>
> {
    await publicContentAuthorizationService.requirePublicContentManageAll();

    return createDraftContentPageUseCase();
}
