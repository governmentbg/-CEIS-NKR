"use server";

import { revalidatePath } from "next/cache";
import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { getConcession } from "../../../concession";
import { concessionSubcontractingPath } from "../concession-subcontracting-path";
import {
    type UpdateConcessionSubcontractingInfoResult,
    updateConcessionSubcontractingInfo,
} from "./update-concession-subcontracting-info";
import {
    type UpdateConcessionSubcontractingInfoFormInput,
    updateConcessionSubcontractingInfoSchema,
} from "./update-concession-subcontracting-info.validation";

export async function updateConcessionSubcontractingInfoAction(
    input: UpdateConcessionSubcontractingInfoFormInput,
): Promise<Result<UpdateConcessionSubcontractingInfoResult>> {
    const validationResult = validateInput({
        schema: updateConcessionSubcontractingInfoSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const { concessionId } = validationResult.value;

    const concession = await getConcession(concessionId);
    if (!concession || concession.isAmendment) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    await concessionAuthorizationService.canManageConcession(concession);

    const result = await updateConcessionSubcontractingInfo(
        concession,
        validationResult.value,
    );
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(concessionSubcontractingPath(concession));
    return result;
}
