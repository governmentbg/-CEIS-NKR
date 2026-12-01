"use server";

import { revalidatePath } from "next/cache";

import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { getConcession } from "../get-concession/get-concession";
import { discardConcessionAmendmentUseCase } from "./discard-concession-amendment";
import {
    type DiscardConcessionAmendmentInput,
    discardConcessionAmendmentSchema,
} from "./discard-concession-amendment.validation";

export async function discardConcessionAmendmentAction(
    input: DiscardConcessionAmendmentInput,
): Promise<Result<{ originalConcessionId: string }>> {
    const validationResult = validateInput({
        schema: discardConcessionAmendmentSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const amendment = await getConcession(validationResult.value.amendmentId);
    if (!amendment) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    await concessionAuthorizationService.canManageConcession(amendment);

    const result = await discardConcessionAmendmentUseCase(amendment);
    if (!result.isSuccess) {
        return result;
    }

    // Both the detail page and the listing carry the amendment affordances, and
    // this action is reachable from either, so both are revalidated.
    revalidatePath(
        `/concedent/${amendment.concedentOrganizationId}/concessions/${result.value.originalConcessionId}`,
        "layout",
    );
    revalidatePath(
        `/concedent/${amendment.concedentOrganizationId}/concessions`,
    );
    return result;
}
