import "server-only";

import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { concessionSubcontractingContractRepository } from "../../infrastructure/concession-subcontracting-contract-repository";
import { concessionSubcontractingRepository } from "../../infrastructure/concession-subcontracting-repository";

// Purges everything subcontracting a concession owns, contracts included, for
// the hard-delete sweep only: contracts are otherwise never deleted, but a
// purged draft takes all of its data with it. Contracts go first because
// their join rows reference the activities.
export async function deleteConcessionSubcontracting(
    concessionId: string,
): Promise<void> {
    await executeInTransaction(async () => {
        await concessionSubcontractingContractRepository.deleteAllByConcessionId(
            concessionId,
        );
        await concessionSubcontractingRepository.deleteByConcessionId(
            concessionId,
        );
    });
}
