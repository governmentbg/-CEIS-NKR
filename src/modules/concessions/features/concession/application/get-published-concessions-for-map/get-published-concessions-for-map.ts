import "server-only";

import { concessionReadOnlyRepository } from "../../infrastructure/concession-read-only-repository";
import type { ConcessionMapPin } from "../../infrastructure/models/concession-read-models";

export function getPublishedConcessionsForMap(): Promise<
    readonly ConcessionMapPin[]
> {
    return concessionReadOnlyRepository.findAllForPublicMap();
}
