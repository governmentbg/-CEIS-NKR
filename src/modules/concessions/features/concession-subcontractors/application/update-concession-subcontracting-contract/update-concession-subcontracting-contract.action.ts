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
import { updateConcessionSubcontractingContract } from "./update-concession-subcontracting-contract";
import {
    type UpdateConcessionSubcontractingContractFormInput,
    updateConcessionSubcontractingContractSchema,
} from "./update-concession-subcontracting-contract.validation";

export async function updateConcessionSubcontractingContractAction(
    input: UpdateConcessionSubcontractingContractFormInput,
): Promise<Result> {
    const validationResult = validateInput({
        schema: updateConcessionSubcontractingContractSchema,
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

    const result = await updateConcessionSubcontractingContract(
        concession,
        validationResult.value,
    );
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(concessionSubcontractingPath(concession));
    return result;
}
