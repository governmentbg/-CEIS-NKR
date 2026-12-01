"use server";

import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import {
    type PublicationFormValidationReport,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { loadPublicationForAction } from "../load-publication-for-action";
import { createProcedureBindingResolver } from "../procedure-binding-resolver";
import {
    type ValidateProcedurePublicationDraftInput,
    validateProcedurePublicationDraftSchema,
} from "./validate-procedure-publication-draft.validation";

export async function validateProcedurePublicationDraftAction(
    input: ValidateProcedurePublicationDraftInput,
): Promise<Result<PublicationFormValidationReport>> {
    const validationResult = validateInput({
        schema: validateProcedurePublicationDraftSchema,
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

    return publicationFormService.validateDraft(
        target.publicationFormId,
        createProcedureBindingResolver(target.procedure),
    );
}
