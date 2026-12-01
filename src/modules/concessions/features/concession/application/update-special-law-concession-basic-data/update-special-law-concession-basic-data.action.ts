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
import { updateSpecialLawConcessionBasicDataUseCase } from "./update-special-law-concession-basic-data";
import {
    type UpdateSpecialLawConcessionBasicDataFormInput,
    updateSpecialLawConcessionBasicDataSchema,
} from "./update-special-law-concession-basic-data.validation";

export async function updateSpecialLawConcessionBasicDataAction(
    input: UpdateSpecialLawConcessionBasicDataFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: updateSpecialLawConcessionBasicDataSchema,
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

    const result = await updateSpecialLawConcessionBasicDataUseCase(
        concession,
        validationResult.value,
    );
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${concession.concedentOrganizationId}/concessions`,
    );
    return success();
}
