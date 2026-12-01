import "server-only";

import { concessionReadOnlyRepository } from "../../infrastructure/concession-read-only-repository";
import type { PubliclyVisibleConcessionDto } from "../../infrastructure/models/concession-read-models";

export function findChangedPubliclyVisibleConcessions(
    concessionIds: readonly string[],
    updatedFrom: Date,
    updatedBefore: Date,
): Promise<readonly PubliclyVisibleConcessionDto[]> {
    return concessionReadOnlyRepository.findChangedPubliclyVisible(
        concessionIds,
        updatedFrom,
        updatedBefore,
    );
}
