"use server";

import { revalidatePath } from "next/cache";

import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { loadPublicationForAction } from "../load-publication-for-action";
import { recordProcedureStateGazetteIssue } from "./record-procedure-state-gazette-issue";
import {
    type RecordProcedureStateGazetteIssueInput,
    recordProcedureStateGazetteIssueSchema,
} from "./record-procedure-state-gazette-issue.validation";

export async function recordProcedureStateGazetteIssueAction(
    input: RecordProcedureStateGazetteIssueInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: recordProcedureStateGazetteIssueSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    await procedureAuthorizationService.canManageProcedurePublication(
        validationResult.value.procedurePublicationId,
    );

    const target = await loadPublicationForAction(
        validationResult.value.procedurePublicationId,
    );
    if (!target) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const result = await recordProcedureStateGazetteIssue({
        procedurePublicationId: validationResult.value.procedurePublicationId,
        stateGazetteIssueNumber: validationResult.value.stateGazetteIssueNumber,
        stateGazetteIssueDate: validationResult.value.stateGazetteIssueDate,
    });
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${target.procedure.concedentOrganizationId}/procedures/${target.procedure.id}`,
        "layout",
    );

    return result;
}
