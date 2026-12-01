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
import { discardProcedureAmendmentUseCase } from "./discard-procedure-amendment";
import {
    type DiscardProcedureAmendmentInput,
    discardProcedureAmendmentSchema,
} from "./discard-procedure-amendment.validation";

export async function discardProcedureAmendmentAction(
    input: DiscardProcedureAmendmentInput,
): Promise<Result<{ originalProcedureId: string }>> {
    const validationResult = validateInput({
        schema: discardProcedureAmendmentSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const amendment = await getProcedure(validationResult.value.amendmentId);
    if (!amendment) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    await procedureAuthorizationService.canManageProcedure(amendment);

    const result = await discardProcedureAmendmentUseCase(amendment);
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${amendment.concedentOrganizationId}/procedures/${result.value.originalProcedureId}`,
    );
    revalidatePath(
        `/concedent/${amendment.concedentOrganizationId}/procedures`,
    );
    return result;
}
