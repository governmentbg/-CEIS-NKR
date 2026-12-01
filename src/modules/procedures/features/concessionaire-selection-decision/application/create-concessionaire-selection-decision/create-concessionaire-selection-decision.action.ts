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
import { getProcedure } from "../../../procedure";
import { createConcessionaireSelectionDecisionUseCase } from "./create-concessionaire-selection-decision";
import {
    type CreateConcessionaireSelectionDecisionFormInput,
    createConcessionaireSelectionDecisionSchema,
} from "./create-concessionaire-selection-decision.validation";

export async function createConcessionaireSelectionDecisionAction(
    input: CreateConcessionaireSelectionDecisionFormInput,
): Promise<Result<{ concessionaireSelectionDecisionId: string }>> {
    const validationResult = validateInput({
        schema: createConcessionaireSelectionDecisionSchema,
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

    const result = await createConcessionaireSelectionDecisionUseCase(
        procedure,
        validationResult.value.kind,
    );
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${procedure.concedentOrganizationId}/procedures/${procedure.id}`,
        "layout",
    );

    return result;
}
