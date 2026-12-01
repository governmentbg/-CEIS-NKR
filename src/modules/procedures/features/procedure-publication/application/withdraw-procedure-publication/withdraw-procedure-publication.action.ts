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
import { withdrawProcedurePublication } from "./withdraw-procedure-publication";
import {
    type WithdrawProcedurePublicationInput,
    withdrawProcedurePublicationSchema,
} from "./withdraw-procedure-publication.validation";

export async function withdrawProcedurePublicationAction(
    input: WithdrawProcedurePublicationInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: withdrawProcedurePublicationSchema,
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

    const result = await withdrawProcedurePublication({
        procedurePublicationId: validationResult.value.procedurePublicationId,
        procedure: target.procedure,
    });
    if (!result.isSuccess) {
        return result;
    }

    // The withdraw returns the procedure to Draft, which unlocks every step page
    // in the wizard, so the whole subtree is revalidated.
    revalidatePath(
        `/concedent/${target.procedure.concedentOrganizationId}/procedures/${target.procedure.id}`,
        "layout",
    );

    return result;
}
