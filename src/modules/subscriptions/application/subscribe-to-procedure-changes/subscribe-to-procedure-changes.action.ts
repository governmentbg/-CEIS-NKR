"use server";

import { getRequestLocale } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { getRequestIpAddress } from "@/building-blocks/infrastructure/http";
import type { RequestSubscriptionConfirmationResult } from "../request-subscription-confirmation/request-subscription-confirmation";
import { subscribeToProcedureChanges } from "./subscribe-to-procedure-changes";
import {
    type SubscribeToProcedureChangesFormInput,
    subscribeToProcedureChangesSchema,
} from "./subscribe-to-procedure-changes.validation";

export async function subscribeToProcedureChangesAction(
    input: SubscribeToProcedureChangesFormInput,
): Promise<Result<RequestSubscriptionConfirmationResult>> {
    const validationResult = validateInput({
        schema: subscribeToProcedureChangesSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const [locale, ipAddress] = await Promise.all([
        getRequestLocale(),
        getRequestIpAddress(),
    ]);

    return subscribeToProcedureChanges({
        email: validationResult.value.email,
        locale,
        procedureId: validationResult.value.procedureId,
        ipAddress,
    });
}
