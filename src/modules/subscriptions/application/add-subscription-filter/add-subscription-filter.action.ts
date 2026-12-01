"use server";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { addSubscriptionFilter } from "./add-subscription-filter";
import {
    type AddSubscriptionFilterFormInput,
    addSubscriptionFilterSchema,
} from "./add-subscription-filter.validation";

export async function addSubscriptionFilterAction(
    input: AddSubscriptionFilterFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: addSubscriptionFilterSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    return addSubscriptionFilter(validationResult.value);
}
