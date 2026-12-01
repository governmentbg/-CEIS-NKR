"use server";

import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { loadPublicationForAction } from "../load-publication-for-action";
import { createProcedureBindingResolver } from "../procedure-binding-resolver";
import {
    type SaveProcedurePublicationDraftInput,
    saveProcedurePublicationDraftSchema,
} from "./save-procedure-publication-draft.validation";

export async function saveProcedurePublicationDraftAction(
    input: SaveProcedurePublicationDraftInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: saveProcedurePublicationDraftSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const target = await loadPublicationForAction(
        validationResult.value.procedurePublicationId,
    );
    if (!target) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    await procedureAuthorizationService.canManageProcedure(target.procedure);

    const result = await publicationFormService.saveDraft(
        target.publicationFormId,
        validationResult.value.answers,
        createProcedureBindingResolver(target.procedure),
    );
    return result;
}
