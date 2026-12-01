"use server";

import { revalidatePath } from "next/cache";

import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { getConcession } from "../get-concession/get-concession";
import {
    type SubmitConcessionForPublicationOutcome,
    submitConcessionForPublication,
} from "./submit-concession-for-publication";
import {
    type SubmitConcessionForPublicationInput,
    submitConcessionForPublicationSchema,
} from "./submit-concession-for-publication.validation";

export async function submitConcessionForPublicationAction(
    input: SubmitConcessionForPublicationInput,
): Promise<Result<SubmitConcessionForPublicationOutcome>> {
    const validationResult = validateInput({
        schema: submitConcessionForPublicationSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const [concession, currentUser] = await Promise.all([
        getConcession(validationResult.value.concessionId),
        authorizationService.getRequiredCurrentUserContext(),
    ]);
    if (!concession) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    await concessionAuthorizationService.canManageConcession(concession);

    const result = await submitConcessionForPublication({
        concession,
        noticeAuthorEmail: currentUser.email,
    });
    if (!result.isSuccess || result.value.outcome !== "submitted") {
        return result;
    }

    // Publishing moves the concession out of Draft, which locks every step page
    // in the wizard, so the whole subtree is revalidated.
    revalidatePath(
        `/concedent/${concession.concedentOrganizationId}/concessions/${concession.id}`,
        "layout",
    );
    return result;
}
