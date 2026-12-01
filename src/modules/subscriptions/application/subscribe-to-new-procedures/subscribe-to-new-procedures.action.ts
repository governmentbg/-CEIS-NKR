"use server";

import { getRequestLocale } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { getRequestIpAddress } from "@/building-blocks/infrastructure/http";
import type { RequestSubscriptionConfirmationResult } from "../request-subscription-confirmation/request-subscription-confirmation";
import { subscribeToNewProcedures } from "./subscribe-to-new-procedures";
import {
    type SubscribeToNewProceduresFormInput,
    subscribeToNewProceduresSchema,
} from "./subscribe-to-new-procedures.validation";

export async function subscribeToNewProceduresAction(
    input: SubscribeToNewProceduresFormInput,
): Promise<Result<RequestSubscriptionConfirmationResult>> {
    const validationResult = validateInput({
        schema: subscribeToNewProceduresSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const [locale, ipAddress] = await Promise.all([
        getRequestLocale(),
        getRequestIpAddress(),
    ]);

    return subscribeToNewProcedures({
        email: validationResult.value.email,
        locale,
        filters: validationResult.value.filters,
        ipAddress,
    });
}
