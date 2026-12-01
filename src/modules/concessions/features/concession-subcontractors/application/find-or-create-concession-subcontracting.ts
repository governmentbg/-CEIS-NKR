import "server-only";

import { type Result, success } from "@/building-blocks/domain/result";
import { ConcessionSubcontracting } from "../domain/concession-subcontracting";
import { concessionSubcontractingRepository } from "../infrastructure/concession-subcontracting-repository";

// Section 1 has no separate "initialize" step, so its first save must be able
// to create the row lazily.
export async function findOrCreateConcessionSubcontracting(
    concessionId: string,
): Promise<Result<ConcessionSubcontracting>> {
    const existing =
        await concessionSubcontractingRepository.findByConcessionId(
            concessionId,
        );
    if (existing) {
        return success(existing);
    }

    return ConcessionSubcontracting.create({ concessionId });
}
