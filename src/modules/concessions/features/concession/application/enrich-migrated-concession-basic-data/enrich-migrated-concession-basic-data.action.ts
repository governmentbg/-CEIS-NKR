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
import { enrichMigratedConcessionBasicDataUseCase } from "./enrich-migrated-concession-basic-data";
import {
    type EnrichMigratedConcessionBasicDataFormInput,
    enrichMigratedConcessionBasicDataSchema,
} from "./enrich-migrated-concession-basic-data.validation";

export async function enrichMigratedConcessionBasicDataAction(
    input: EnrichMigratedConcessionBasicDataFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: enrichMigratedConcessionBasicDataSchema,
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

    const result = await enrichMigratedConcessionBasicDataUseCase(
        validationResult.value,
    );
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${concession.concedentOrganizationId}/concessions/${concession.id}`,
        "layout",
    );
    revalidatePath(
        `/concedent/${concession.concedentOrganizationId}/concessions`,
    );

    return success();
}
