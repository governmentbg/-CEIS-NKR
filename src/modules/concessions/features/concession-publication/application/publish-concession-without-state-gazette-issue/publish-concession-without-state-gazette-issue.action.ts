"use server";

import { revalidatePath } from "next/cache";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { publishConcessionWithoutStateGazetteIssue } from "./publish-concession-without-state-gazette-issue";
import {
    type PublishConcessionWithoutStateGazetteIssueInput,
    publishConcessionWithoutStateGazetteIssueSchema,
} from "./publish-concession-without-state-gazette-issue.validation";

export async function publishConcessionWithoutStateGazetteIssueAction(
    input: PublishConcessionWithoutStateGazetteIssueInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: publishConcessionWithoutStateGazetteIssueSchema,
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

    const result = await publishConcessionWithoutStateGazetteIssue({
        concessionPublication,
        concession,
    });
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${concession.concedentOrganizationId}/concessions/${concession.id}`,
        "layout",
    );

    return result;
}
