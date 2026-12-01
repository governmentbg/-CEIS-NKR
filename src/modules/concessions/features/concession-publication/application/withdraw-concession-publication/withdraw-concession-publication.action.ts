"use server";

import { revalidatePath } from "next/cache";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { withdrawConcessionPublication } from "./withdraw-concession-publication";
import {
    type WithdrawConcessionPublicationInput,
    withdrawConcessionPublicationSchema,
} from "./withdraw-concession-publication.validation";

export async function withdrawConcessionPublicationAction(
    input: WithdrawConcessionPublicationInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: withdrawConcessionPublicationSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const authorizationResult =
        await concessionAuthorizationService.canManageConcessionPublication(
            validationResult.value.concessionPublicationId,
        );
    if (!authorizationResult.isSuccess) {
        return authorizationResult;
    }

    const { concessionPublication, concession } = authorizationResult.value;

    const result = await withdrawConcessionPublication({
        concessionPublication,
        concession,
    });
    if (!result.isSuccess) {
        return result;
    }

    // The withdraw returns the concession to Draft, which unlocks every step
    // page in the wizard, so the whole subtree is revalidated.
    revalidatePath(
        `/concedent/${concession.concedentOrganizationId}/concessions/${concession.id}`,
        "layout",
    );

    return result;
}
