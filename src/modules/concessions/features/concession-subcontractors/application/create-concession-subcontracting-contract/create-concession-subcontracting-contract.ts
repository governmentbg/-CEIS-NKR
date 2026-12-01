import "server-only";

import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import type { Concession } from "../../../concession";
import { ConcessionSubcontractingContract } from "../../domain/concession-subcontracting-contract";
import { concessionSubcontractingContractRepository } from "../../infrastructure/concession-subcontracting-contract-repository";
import { validateConcessionSubcontractingContractReferences } from "../validate-concession-subcontracting-contract-references";
import type { CreateConcessionSubcontractingContractInput } from "./create-concession-subcontracting-contract.validation";

export interface CreateConcessionSubcontractingContractResult {
    readonly contractId: string;
}

export async function createConcessionSubcontractingContract(
    concession: Concession,
    input: CreateConcessionSubcontractingContractInput,
): Promise<Result<CreateConcessionSubcontractingContractResult>> {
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

    const createResult = ConcessionSubcontractingContract.create(input);
    if (!createResult.isSuccess) {
        return createResult;
    }

    await executeInTransaction(() =>
        concessionSubcontractingContractRepository.create(createResult.value),
    );

    return success({ contractId: createResult.value.id });
}
