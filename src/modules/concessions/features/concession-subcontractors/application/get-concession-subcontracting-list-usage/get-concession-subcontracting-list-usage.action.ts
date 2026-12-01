"use server";

import { str } from "@/building-blocks/application/localization";
import { validateInput } from "@/building-blocks/application/validation";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { getConcession } from "../../../concession";
import type { ConcessionSubcontractingContractUsage } from "../../infrastructure/concession-subcontracting-read-only-repository";
import { getConcessionSubcontractingListUsage } from "./get-concession-subcontracting-list-usage";
import {
    type GetConcessionSubcontractingListUsageFormInput,
    getConcessionSubcontractingListUsageSchema,
} from "./get-concession-subcontracting-list-usage.validation";

export async function getConcessionSubcontractingListUsageAction(
    input: GetConcessionSubcontractingListUsageFormInput,
): Promise<Result<readonly ConcessionSubcontractingContractUsage[]>> {
    const validationResult = validateInput({
        schema: getConcessionSubcontractingListUsageSchema,
        input,
    });
    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const concession = await getConcession(validationResult.value.concessionId);
    if (!concession || concession.isAmendment) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    await concessionAuthorizationService.canManageConcession(concession);

    return success(
        await getConcessionSubcontractingListUsage(validationResult.value),
    );
}
