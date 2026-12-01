"use server";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import {
    type PublicationFormValidationReport,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { createConcessionExecutionInfoBindingResolver } from "../concession-execution-info-binding-resolver";
import {
    type ValidateConcessionExecutionInfoDraftInput,
    validateConcessionExecutionInfoDraftSchema,
} from "./validate-concession-execution-info-draft.validation";

// A passing report promotes the form to ReadyToSubmit — the request's
// «Готов за публикуване» checkpoint.
export async function validateConcessionExecutionInfoDraftAction(
    input: ValidateConcessionExecutionInfoDraftInput,
): Promise<Result<PublicationFormValidationReport>> {
    const validationResult = validateInput({
        schema: validateConcessionExecutionInfoDraftSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const authorized =
        await concessionAuthorizationService.canManageConcessionExecutionInfo({
            executionInfoId: validationResult.value.executionInfoId,
        });
    if (!authorized.isSuccess) {
        return authorized;
    }

    const { executionInfo, concession } = authorized.value;

    return publicationFormService.validateDraft(
        executionInfo.publicationFormId,
        createConcessionExecutionInfoBindingResolver(concession, executionInfo),
    );
}
