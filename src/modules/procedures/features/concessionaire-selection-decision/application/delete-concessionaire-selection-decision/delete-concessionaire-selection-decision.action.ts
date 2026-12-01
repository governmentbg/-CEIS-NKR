"use server";

import { revalidatePath } from "next/cache";

import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { getProcedure } from "../../../procedure";
import { concessionaireSelectionDecisionRepository } from "../../infrastructure/concessionaire-selection-decision-repository";
import { deleteConcessionaireSelectionDecisionUseCase } from "./delete-concessionaire-selection-decision";
import {
    type DeleteConcessionaireSelectionDecisionFormInput,
    deleteConcessionaireSelectionDecisionSchema,
} from "./delete-concessionaire-selection-decision.validation";

export async function deleteConcessionaireSelectionDecisionAction(
    input: DeleteConcessionaireSelectionDecisionFormInput,
): Promise<Result<{ procedureId: string; concedentOrganizationId: string }>> {
    const validationResult = validateInput({
        schema: deleteConcessionaireSelectionDecisionSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const decision = await concessionaireSelectionDecisionRepository.findById(
        validationResult.value.concessionaireSelectionDecisionId,
    );
    if (!decision) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    await procedureAuthorizationService.canManageConcessionaireSelectionDecision(
        decision,
    );

    const procedure = await getProcedure(decision.procedureId);
    if (!procedure) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const result = await deleteConcessionaireSelectionDecisionUseCase(decision);
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${procedure.concedentOrganizationId}/procedures/${procedure.id}`,
        "layout",
    );

    return success({
        procedureId: procedure.id,
        concedentOrganizationId: procedure.concedentOrganizationId,
    });
}
