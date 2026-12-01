"use server";

import { getRequestLocale } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { getRequestIpAddress } from "@/building-blocks/infrastructure/http";
import type { RequestSubscriptionConfirmationResult } from "../request-subscription-confirmation/request-subscription-confirmation";
import { subscribeToConcessionChanges } from "./subscribe-to-concession-changes";
import {
    type SubscribeToConcessionChangesFormInput,
    subscribeToConcessionChangesSchema,
} from "./subscribe-to-concession-changes.validation";

export async function subscribeToConcessionChangesAction(
    input: SubscribeToConcessionChangesFormInput,
): Promise<Result<RequestSubscriptionConfirmationResult>> {
    const validationResult = validateInput({
        schema: subscribeToConcessionChangesSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const [locale, ipAddress] = await Promise.all([
        getRequestLocale(),
        getRequestIpAddress(),
    ]);

    return subscribeToConcessionChanges({
        email: validationResult.value.email,
        locale,
        concessionId: validationResult.value.concessionId,
        ipAddress,
    });
}
