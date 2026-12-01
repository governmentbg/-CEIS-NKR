"use server";

import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { createConcessionBindingResolver } from "../concession-binding-resolver";
import { loadPublicationForAction } from "../load-publication-for-action";
import {
    type SaveConcessionPublicationDraftInput,
    saveConcessionPublicationDraftSchema,
} from "./save-concession-publication-draft.validation";

export async function saveConcessionPublicationDraftAction(
    input: SaveConcessionPublicationDraftInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: saveConcessionPublicationDraftSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const target = await loadPublicationForAction(
        validationResult.value.concessionPublicationId,
    );
    if (!target) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    await concessionAuthorizationService.canManageConcession(target.concession);

    return publicationFormService.saveDraft(
        target.publicationFormId,
        validationResult.value.answers,
        createConcessionBindingResolver(target.concession),
    );
}
