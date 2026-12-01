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
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { getConcession } from "../get-concession/get-concession";
import { updateConcessionBasicDataUseCase } from "./update-concession-basic-data";
import {
    type UpdateConcessionBasicDataFormInput,
    updateConcessionBasicDataSchema,
} from "./update-concession-basic-data.validation";

export async function updateConcessionBasicDataAction(
    input: UpdateConcessionBasicDataFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: updateConcessionBasicDataSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const concession = await getConcession(validationResult.value.concessionId);
    if (!concession) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    await concessionAuthorizationService.canManageConcession(concession);

    const result = await updateConcessionBasicDataUseCase(
        concession,
        validationResult.value,
    );
    if (!result.isSuccess) {
        return result;
    }

    // Revalidating the list (its rows show the name and status) is enough: any
    // revalidation inside a Server Action re-renders the current route tree, so
    // the workspace layout and its step completion icons refresh on every
    // autosave, while the form survives because the page keys it by concession
    // id (verified in the running app for docs/adr/0017).
    revalidatePath(
        `/concedent/${concession.concedentOrganizationId}/concessions`,
    );
    return success();
}
