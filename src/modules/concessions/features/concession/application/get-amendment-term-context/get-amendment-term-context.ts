import "server-only";

import type {
    Concession,
    ConcessionAmendmentTermContext,
} from "../../domain/concession";
import { concessionRepository } from "../../infrastructure/concession-repository";

export async function getAmendmentTermContext(
    concession: Concession,
): Promise<ConcessionAmendmentTermContext> {
    if (
        concession.amendmentOfConcessionId === null ||
        concession.initialContractDurationMonths === null
    ) {
        return {};
    }

    const original = await concessionRepository.findById(
        concession.amendmentOfConcessionId,
    );

    return {
        originalContractDurationMonths:
            original?.contractDurationMonths ?? null,
    };
}
