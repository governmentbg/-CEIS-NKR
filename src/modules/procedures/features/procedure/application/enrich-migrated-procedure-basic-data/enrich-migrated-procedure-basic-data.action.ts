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
import { getProcedure } from "../get-procedure/get-procedure";
import { enrichMigratedProcedureBasicDataUseCase } from "./enrich-migrated-procedure-basic-data";
import {
    type EnrichMigratedProcedureBasicDataFormInput,
    enrichMigratedProcedureBasicDataSchema,
} from "./enrich-migrated-procedure-basic-data.validation";

export async function enrichMigratedProcedureBasicDataAction(
    input: EnrichMigratedProcedureBasicDataFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: enrichMigratedProcedureBasicDataSchema,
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

    const result = await enrichMigratedProcedureBasicDataUseCase(
        validationResult.value,
    );
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(
        `/concedent/${procedure.concedentOrganizationId}/procedures/${procedure.id}`,
        "layout",
    );
    revalidatePath(
        `/concedent/${procedure.concedentOrganizationId}/procedures`,
    );

    return success();
}
