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
    type CreateConcessionSubcontractingContractResult,
    createConcessionSubcontractingContract,
} from "./create-concession-subcontracting-contract";
import {
    type CreateConcessionSubcontractingContractFormInput,
    createConcessionSubcontractingContractSchema,
} from "./create-concession-subcontracting-contract.validation";

export async function createConcessionSubcontractingContractAction(
    input: CreateConcessionSubcontractingContractFormInput,
): Promise<Result<CreateConcessionSubcontractingContractResult>> {
    const validationResult = validateInput({
        schema: createConcessionSubcontractingContractSchema,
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

    const result = await createConcessionSubcontractingContract(
        concession,
        validationResult.value,
    );
    if (!result.isSuccess) {
        return result;
    }

    revalidatePath(concessionSubcontractingPath(concession));
    return result;
}
