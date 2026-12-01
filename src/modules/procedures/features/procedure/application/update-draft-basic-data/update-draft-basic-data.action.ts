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
import {
    getProcedure,
    type UpdateDraftBasicDataFormInput,
    updateDraftBasicDataSchema,
} from "../..";
import { updateDraftBasicDataUseCase } from "./update-draft-basic-data";

export async function updateDraftBasicDataAction(
    input: UpdateDraftBasicDataFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: updateDraftBasicDataSchema,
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

    const result = await updateDraftBasicDataUseCase(
        procedure,
        validationResult.value,
    );
    if (!result.isSuccess) {
        return result;
    }

    // Revalidating the list (its rows show the name/status) is enough: any
    // revalidation inside a Server Action re-renders the current route tree, so
    // the workspace layout and its step completion icons refresh on every
    // autosave, while the form survives because the page keys it by procedure id
    // (verified in the running app for docs/adr/0016).
    const organizationId = procedure.concedentOrganizationId;
    revalidatePath(`/concedent/${organizationId}/procedures`);
    return success();
}
