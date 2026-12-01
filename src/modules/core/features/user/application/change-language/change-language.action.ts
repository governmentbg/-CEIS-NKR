"use server";

import { featureFlags } from "@/building-blocks/application/feature-flags";
import {
    setRequestLanguage,
    str,
} from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import { changeLanguageUseCase } from "./change-language";
import { changeLanguageSchema } from "./change-language.validation";

export async function changeLanguageAction(
    culture: CultureType,
): Promise<Result> {
    if (!featureFlags.canChangeLanguage) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.core.languageSwitcher.changeFailed,
        });
    }

    const validationResult = validateInput({
        schema: changeLanguageSchema,
        input: { culture },
        messageKeyword: str.core.languageSwitcher.changeFailed,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const currentUser = await authorizationService.getCurrentUserContext();

    if (currentUser) {
        const result = await changeLanguageUseCase({
            ...validationResult.value,
            userId: currentUser.id,
        });

        if (!result.isSuccess) {
            return result;
        }
    }

    await setRequestLanguage(validationResult.value.culture);

    return success();
}
