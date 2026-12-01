"use server";

import { revalidatePath } from "next/cache";
import { featureFlags } from "@/building-blocks/application/feature-flags";
import {
    setRequestLanguage,
    str,
} from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import { updateCurrentUserProfileUseCase } from "./update-current-user-profile";
import {
    type UpdateCurrentUserProfileFormInput,
    updateCurrentUserProfileSchema,
} from "./update-current-user-profile.validation";

export async function updateCurrentUserProfileAction(
    input: UpdateCurrentUserProfileFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: updateCurrentUserProfileSchema,
        input,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const currentUser =
        await authorizationService.getRequiredCurrentUserContext();

    if (!featureFlags.canChangeLanguage) {
        if (validationResult.value.culture !== currentUser.culture) {
            return failure({
                kind: failureKind.state,
                messageKeyword: str.core.validation.invalid,
            });
        }
    }

    const result = await updateCurrentUserProfileUseCase({
        ...validationResult.value,
        userId: currentUser.id,
    });

    if (!result.isSuccess) {
        return result;
    }

    await setRequestLanguage(validationResult.value.culture);

    revalidatePath("/user-profile");

    return result;
}
