"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { PublicContentItemType } from "../../domain/public-content-item-type";
import { publicContentAuthorizationService } from "../../public-content-authorization-service";
import { createPublicContentItemUseCase } from "../create-public-content-item/create-public-content-item";
import {
    type CreateExternalLinkPublicContentItemFormInput,
    createExternalLinkPublicContentItemSchema,
} from "./create-external-link-public-content-item.validation";

export async function createExternalLinkPublicContentItemAction(
    input: CreateExternalLinkPublicContentItemFormInput,
): Promise<Result> {
    await publicContentAuthorizationService.requirePublicContentManageAll();

    const validationResult = validateInput({
        schema: createExternalLinkPublicContentItemSchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const result = await createPublicContentItemUseCase({
        type: PublicContentItemType.ExternalLink,
        ...validationResult.value,
    });

    if (!result.isSuccess) {
        return result;
    }

    revalidatePath("/admin/public-content");
    redirect("/admin/public-content");
}
