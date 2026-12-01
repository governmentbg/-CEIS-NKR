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
    type PublishProcedureAmendmentOutcome,
    publishProcedureAmendment,
} from "./publish-procedure-amendment";
import {
    type PublishProcedureAmendmentInput,
    publishProcedureAmendmentSchema,
} from "./publish-procedure-amendment.validation";

export async function publishProcedureAmendmentAction(
    input: PublishProcedureAmendmentInput,
): Promise<Result<PublishProcedureAmendmentOutcome>> {
    const validationResult = validateInput({
        schema: publishProcedureAmendmentSchema,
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

    if (!procedure.isAmendment) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.notAnAmendment,
        });
    }

    const result = await publishProcedureAmendment({
        procedure,
        noticeAuthorEmail: currentUser.email,
    });
    if (!result.isSuccess || result.value.outcome !== "submitted") {
        return result;
    }

    revalidatePath(
        `/concedent/${procedure.concedentOrganizationId}/procedures/${procedure.id}`,
        "layout",
    );
    revalidatePath(
        `/concedent/${procedure.concedentOrganizationId}/procedures/${result.value.originalProcedureId}`,
        "layout",
    );
    return result;
}
