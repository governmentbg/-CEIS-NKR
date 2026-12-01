"use server";

import { getRequestLocale } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { getRequestIpAddress } from "@/building-blocks/infrastructure/http";
import type { RequestSubscriptionConfirmationResult } from "../request-subscription-confirmation/request-subscription-confirmation";
import { subscribeToNewConcessions } from "./subscribe-to-new-concessions";
import {
    type SubscribeToNewConcessionsFormInput,
    subscribeToNewConcessionsSchema,
} from "./subscribe-to-new-concessions.validation";

export async function subscribeToNewConcessionsAction(
    input: SubscribeToNewConcessionsFormInput,
): Promise<Result<RequestSubscriptionConfirmationResult>> {
    const validationResult = validateInput({
        schema: subscribeToNewConcessionsSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const [locale, ipAddress] = await Promise.all([
        getRequestLocale(),
        getRequestIpAddress(),
    ]);

    return subscribeToNewConcessions({
        email: validationResult.value.email,
        locale,
        filters: validationResult.value.filters,
        ipAddress,
    });
}
