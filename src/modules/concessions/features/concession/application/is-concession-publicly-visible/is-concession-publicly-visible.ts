import "server-only";

import { concessionReadOnlyRepository } from "../../infrastructure/concession-read-only-repository";

export function isConcessionPubliclyVisible(
    concessionId: string,
): Promise<boolean> {
    return concessionReadOnlyRepository.isPubliclyVisible(concessionId);
}
