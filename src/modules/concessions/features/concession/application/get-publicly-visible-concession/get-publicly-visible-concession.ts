import "server-only";

import { concessionReadOnlyRepository } from "../../infrastructure/concession-read-only-repository";
import type { PubliclyVisibleConcessionDto } from "../../infrastructure/models/concession-read-models";

export function getPubliclyVisibleConcession(
    concessionId: string,
): Promise<PubliclyVisibleConcessionDto | null> {
    return concessionReadOnlyRepository.findPubliclyVisibleById(concessionId);
}
