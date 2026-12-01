import "server-only";

import { concessionReadOnlyRepository } from "../../infrastructure/concession-read-only-repository";
import type {
    PubliclyVisibleConcessionCriteria,
    PubliclyVisibleConcessionDto,
} from "../../infrastructure/models/concession-read-models";

export type {
    ConcessionKindFilter,
    PubliclyVisibleConcessionCriteria,
    PubliclyVisibleConcessionDto,
} from "../../infrastructure/models/concession-read-models";

export function findPubliclyVisibleConcessions(
    criteria: PubliclyVisibleConcessionCriteria,
): Promise<readonly PubliclyVisibleConcessionDto[]> {
    return concessionReadOnlyRepository.findPubliclyVisible(criteria);
}
