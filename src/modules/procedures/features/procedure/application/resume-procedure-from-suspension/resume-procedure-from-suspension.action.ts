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
import { getProcedure } from "../get-procedure/get-procedure";
import {
    type ResumeProcedureFromSuspensionFormInput,
    resumeProcedureFromSuspensionSchema,
} from "./resume-procedure-from-suspension.validation";
import {
    type ResumeProcedureWithAmendmentResult,
    resumeProcedureWithAmendmentUseCase,
} from "./resume-procedure-with-amendment";

export async function resumeProcedureFromSuspensionAction(
    input: ResumeProcedureFromSuspensionFormInput,
): Promise<Result<ResumeProcedureWithAmendmentResult>> {
    const validationResult = validateInput({
        schema: resumeProcedureFromSuspensionSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const procedure = await getProcedure(validationResult.value.procedureId);
    if (!procedure) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    await procedureAuthorizationService.canManageProcedure(procedure);

    const result = await resumeProcedureWithAmendmentUseCase(procedure);
    if (!result.isSuccess) {
        return result;
    }

    const proceduresPath = `/concedent/${procedure.concedentOrganizationId}/procedures`;
    // "layout" because the status badge, the step navigation and the amendment
    // the resume left behind are all read by the workspace layout.
    revalidatePath(`${proceduresPath}/${procedure.id}`, "layout");
    revalidatePath(`${proceduresPath}/${procedure.id}/management`);
    revalidatePath(proceduresPath);

    return result;
}
