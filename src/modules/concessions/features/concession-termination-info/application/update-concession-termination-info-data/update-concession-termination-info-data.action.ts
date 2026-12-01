"use server";

import { revalidatePath } from "next/cache";

import { validateInput } from "@/building-blocks/application/validation";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import type { Result } from "@/building-blocks/domain/result";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { terminationInfoPath } from "../termination-info-path";
import { updateConcessionTerminationInfoData } from "./update-concession-termination-info-data";
import {
    type UpdateConcessionTerminationInfoDataFormInput,
    updateConcessionTerminationInfoDataTargetSchema,
    updateZpbTerminationInfoDataSchema,
    updateZuchkTerminationInfoDataSchema,
} from "./update-concession-termination-info-data.validation";

export async function updateConcessionTerminationInfoDataAction(
    input: UpdateConcessionTerminationInfoDataFormInput,
): Promise<Result> {
    const targetResult = validateInput({
        schema: updateConcessionTerminationInfoDataTargetSchema,
        input,
    });
    if (!targetResult.isSuccess) {
        return targetResult;
    }

    const authorized =
        await concessionAuthorizationService.canManageConcessionTerminationInfo(
            { terminationInfoId: targetResult.value.terminationInfoId },
        );
    if (!authorized.isSuccess) {
        return authorized;
    }

    const { terminationInfo, concession } = authorized.value;

    const validationResult =
        terminationInfo.law === ConcessionLaw.Zpb
            ? validateInput({
                  schema: updateZpbTerminationInfoDataSchema,
                  input,
              })
            : validateInput({
                  schema: updateZuchkTerminationInfoDataSchema,
                  input,
              });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const result = await updateConcessionTerminationInfoData(
        terminationInfo,
        concession,
        validationResult.value,
    );
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(terminationInfoPath(concession));

    return result;
}
