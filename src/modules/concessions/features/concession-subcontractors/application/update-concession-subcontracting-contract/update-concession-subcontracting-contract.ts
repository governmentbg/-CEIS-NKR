import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import type { Concession } from "../../../concession";
import { concessionSubcontractingContractRepository } from "../../infrastructure/concession-subcontracting-contract-repository";
import { validateConcessionSubcontractingContractReferences } from "../validate-concession-subcontracting-contract-references";
import type { UpdateConcessionSubcontractingContractInput } from "./update-concession-subcontracting-contract.validation";

export async function updateConcessionSubcontractingContract(
    concession: Concession,
    input: UpdateConcessionSubcontractingContractInput,
): Promise<Result> {
    const enrichedResult = concession.ensureNotAwaitingEnrichment();
    if (!enrichedResult.isSuccess) {
        return enrichedResult;
    }

    const referenceValidation =
        await validateConcessionSubcontractingContractReferences(
            input.concessionId,
            input.activityIds,
        );
    if (!referenceValidation.isSuccess) {
        return referenceValidation;
    }

    const contract = await concessionSubcontractingContractRepository.findById(
        input.contractId,
    );
    if (contract?.concessionId !== input.concessionId) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword:
                str.concessions.errors.subcontractingContractNotFound,
        });
    }

    const updateResult = contract.update(input);
    if (!updateResult.isSuccess) {
        return updateResult;
    }

    await executeInTransaction(() =>
        concessionSubcontractingContractRepository.update(contract),
    );

    return success();
}
