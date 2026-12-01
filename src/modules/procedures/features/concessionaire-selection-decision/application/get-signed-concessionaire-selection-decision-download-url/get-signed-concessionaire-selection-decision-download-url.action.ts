"use server";

import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { concessionaireSelectionDecisionRepository } from "../../infrastructure/concessionaire-selection-decision-repository";
import {
    type GetSignedConcessionaireSelectionDecisionDownloadUrlResult,
    getSignedConcessionaireSelectionDecisionDownloadUrlUseCase,
} from "./get-signed-concessionaire-selection-decision-download-url";
import {
    type GetSignedConcessionaireSelectionDecisionDownloadUrlFormInput,
    getSignedConcessionaireSelectionDecisionDownloadUrlSchema,
} from "./get-signed-concessionaire-selection-decision-download-url.validation";

export async function getSignedConcessionaireSelectionDecisionDownloadUrlAction(
    input: GetSignedConcessionaireSelectionDecisionDownloadUrlFormInput,
): Promise<Result<GetSignedConcessionaireSelectionDecisionDownloadUrlResult>> {
    const validationResult = validateInput({
        schema: getSignedConcessionaireSelectionDecisionDownloadUrlSchema,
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

    return await getSignedConcessionaireSelectionDecisionDownloadUrlUseCase(
        decision,
    );
}
