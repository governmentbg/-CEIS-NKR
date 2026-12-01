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
    type PublishConcessionAmendmentOutcome,
    publishConcessionAmendment,
} from "./publish-concession-amendment";
import {
    type PublishConcessionAmendmentInput,
    publishConcessionAmendmentSchema,
} from "./publish-concession-amendment.validation";

export async function publishConcessionAmendmentAction(
    input: PublishConcessionAmendmentInput,
): Promise<Result<PublishConcessionAmendmentOutcome>> {
    const validationResult = validateInput({
        schema: publishConcessionAmendmentSchema,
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

    const result = await publishConcessionAmendment({
        concession,
        noticeAuthorEmail: currentUser.email,
    });
    if (!result.isSuccess || result.value.outcome !== "submitted") {
        return result;
    }

    revalidatePath(
        `/concedent/${concession.concedentOrganizationId}/concessions/${concession.id}`,
        "layout",
    );
    revalidatePath(
        `/concedent/${concession.concedentOrganizationId}/concessions/${result.value.originalConcessionId}`,
        "layout",
    );
    return result;
}
