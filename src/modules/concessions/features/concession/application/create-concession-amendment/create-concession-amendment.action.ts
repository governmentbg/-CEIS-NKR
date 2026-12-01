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
import { createConcessionAmendmentUseCase } from "./create-concession-amendment";
import {
    type CreateConcessionAmendmentInput,
    createConcessionAmendmentSchema,
} from "./create-concession-amendment.validation";

export async function createConcessionAmendmentAction(
    input: CreateConcessionAmendmentInput,
): Promise<Result<{ amendmentId: string }>> {
    const validationResult = validateInput({
        schema: createConcessionAmendmentSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const concession = await getConcession(validationResult.value.concessionId);
    if (!concession) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    await concessionAuthorizationService.canManageConcession(concession);

    const result = await createConcessionAmendmentUseCase(concession);
    if (!result.isSuccess) {
        return result;
    }

    // Both the detail page and the listing carry the amendment affordances, and
    // this action is reachable from either, so both are revalidated.
    revalidatePath(
        `/concedent/${concession.concedentOrganizationId}/concessions/${concession.id}`,
        "layout",
    );
    revalidatePath(
        `/concedent/${concession.concedentOrganizationId}/concessions`,
    );
    return result;
}
