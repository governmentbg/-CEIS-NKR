import "server-only";

import type { ConcessionSubcontractingContract } from "../../domain/concession-subcontracting-contract";
import { concessionSubcontractingContractRepository } from "../../infrastructure/concession-subcontracting-contract-repository";

export async function getConcessionSubcontractingContract(
    concessionId: string,
    contractId: string,
): Promise<ConcessionSubcontractingContract | null> {
    const contract =
        await concessionSubcontractingContractRepository.findById(contractId);

    return contract?.concessionId === concessionId ? contract : null;
}
