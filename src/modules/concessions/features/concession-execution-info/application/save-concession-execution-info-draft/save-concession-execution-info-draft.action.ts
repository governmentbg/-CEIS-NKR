"use server";

import { validateInput } from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { createConcessionExecutionInfoBindingResolver } from "../concession-execution-info-binding-resolver";
import {
    type SaveConcessionExecutionInfoDraftInput,
    saveConcessionExecutionInfoDraftSchema,
} from "./save-concession-execution-info-draft.validation";

// The shared save owns the checkpoint rule: a save that changes the answers of
// a ReadyToSubmit form returns it to Draft, an identical save leaves it.
export async function saveConcessionExecutionInfoDraftAction(
    input: SaveConcessionExecutionInfoDraftInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: saveConcessionExecutionInfoDraftSchema,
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

    return publicationFormService.saveDraft(
        executionInfo.publicationFormId,
        validationResult.value.answers,
        createConcessionExecutionInfoBindingResolver(concession, executionInfo),
    );
}
