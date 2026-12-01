"use server";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { removeSubscriptionFilter } from "./remove-subscription-filter";
import {
    type RemoveSubscriptionFilterFormInput,
    removeSubscriptionFilterSchema,
} from "./remove-subscription-filter.validation";

export async function removeSubscriptionFilterAction(
    input: RemoveSubscriptionFilterFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: removeSubscriptionFilterSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    return removeSubscriptionFilter(validationResult.value);
}
