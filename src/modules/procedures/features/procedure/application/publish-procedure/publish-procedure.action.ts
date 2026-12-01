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
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { getProcedure } from "../get-procedure/get-procedure";
import {
    type PublishProcedureOutcome,
    publishProcedure,
} from "./publish-procedure";
import {
    type PublishProcedureInput,
    publishProcedureSchema,
} from "./publish-procedure.validation";

export async function publishProcedureAction(
    input: PublishProcedureInput,
): Promise<Result<PublishProcedureOutcome>> {
    const validationResult = validateInput({
        schema: publishProcedureSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const [procedure, currentUser] = await Promise.all([
        getProcedure(validationResult.value.procedureId),
        authorizationService.getRequiredCurrentUserContext(),
    ]);
    if (!procedure) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    await procedureAuthorizationService.canManageProcedure(procedure);

    const result = await publishProcedure({
        procedure,
        noticeAuthorEmail: currentUser.email,
    });
    if (!result.isSuccess || result.value.outcome !== "submitted") {
        return result;
    }

    // Publishing moves the procedure out of Draft, which changes every step
    // page in the wizard, so the whole subtree is revalidated.
    revalidatePath(
        `/concedent/${procedure.concedentOrganizationId}/procedures/${procedure.id}`,
        "layout",
    );
    return result;
}
