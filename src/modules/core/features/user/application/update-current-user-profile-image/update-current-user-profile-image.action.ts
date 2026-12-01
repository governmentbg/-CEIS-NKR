"use server";

import { revalidatePath } from "next/cache";
import { validateInput } from "@/building-blocks/application/validation";
import { documentService } from "@/building-blocks/document";
import type { Result } from "@/building-blocks/domain/result";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import {
    type UpdateCurrentUserProfileImageResult,
    updateCurrentUserProfileImage,
} from "./update-current-user-profile-image";
import {
    invalidUserProfileImageKeyword,
    type UpdateCurrentUserProfileImageInput,
    updateCurrentUserProfileImageSchema,
} from "./update-current-user-profile-image.validation";

export async function updateCurrentUserProfileImageAction(
    input: UpdateCurrentUserProfileImageInput,
): Promise<Result<UpdateCurrentUserProfileImageResult>> {
    const currentUser =
        await authorizationService.getRequiredCurrentUserContext();
    const validationResult = validateInput({
        schema: updateCurrentUserProfileImageSchema,
        input,
        messageKeyword: invalidUserProfileImageKeyword,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const documentResult = await documentService.validateForAttach({
        documentId: validationResult.value.documentId,
        scopeId: currentUser.id,
    });

    if (!documentResult.isSuccess) {
        return documentResult;
    }

    const document = documentResult.value;

    const imageUrl = documentService.getPublicDocumentUrl(document);

    const result = await updateCurrentUserProfileImage({
        imageDocumentId: document.id,
        imageUrl,
        userId: currentUser.id,
    });

    if (!result.isSuccess) {
        return result;
    }

    revalidatePath("/user-profile");

    return result;
}
