"use server";

import { revalidatePath } from "next/cache";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { recordConcessionStateGazetteIssue } from "./record-concession-state-gazette-issue";
import {
    type RecordConcessionStateGazetteIssueInput,
    recordConcessionStateGazetteIssueSchema,
} from "./record-concession-state-gazette-issue.validation";

export async function recordConcessionStateGazetteIssueAction(
    input: RecordConcessionStateGazetteIssueInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: recordConcessionStateGazetteIssueSchema,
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

    const { concession } = authorizationResult.value;

    const result = await recordConcessionStateGazetteIssue({
        concessionPublicationId: validationResult.value.concessionPublicationId,
        stateGazetteIssueNumber: validationResult.value.stateGazetteIssueNumber,
        stateGazetteIssueDate: validationResult.value.stateGazetteIssueDate,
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
