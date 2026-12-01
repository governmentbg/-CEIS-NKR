"use server";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { updateSubscriptionFilter } from "./update-subscription-filter";
import {
    type UpdateSubscriptionFilterFormInput,
    updateSubscriptionFilterSchema,
} from "./update-subscription-filter.validation";

export async function updateSubscriptionFilterAction(
    input: UpdateSubscriptionFilterFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: updateSubscriptionFilterSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    return updateSubscriptionFilter(validationResult.value);
}
