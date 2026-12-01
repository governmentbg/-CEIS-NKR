"use server";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { confirmSubscription } from "./confirm-subscription";
import {
    type ConfirmSubscriptionFormInput,
    confirmSubscriptionSchema,
} from "./confirm-subscription.validation";

export async function confirmSubscriptionAction(
    input: ConfirmSubscriptionFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: confirmSubscriptionSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    return confirmSubscription({
        email: validationResult.value.email,
        code: validationResult.value.code,
    });
}
