"use server";

import { featureFlags } from "@/building-blocks/application/feature-flags";
import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { updateSubscriptionLocale } from "./update-subscription-locale";
import {
    type UpdateSubscriptionLocaleFormInput,
    updateSubscriptionLocaleSchema,
} from "./update-subscription-locale.validation";

export async function updateSubscriptionLocaleAction(
    input: UpdateSubscriptionLocaleFormInput,
): Promise<Result> {
    if (!featureFlags.canChangeLanguage) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.core.validation.invalid,
        });
    }

    const validationResult = validateInput({
        schema: updateSubscriptionLocaleSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    return updateSubscriptionLocale(validationResult.value);
}
