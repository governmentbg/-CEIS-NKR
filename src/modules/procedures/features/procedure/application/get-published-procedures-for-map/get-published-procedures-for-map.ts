import "server-only";

import type { ProcedureMapPin } from "../../infrastructure/models/procedure-read-models";
import { procedureReadOnlyRepository } from "../../infrastructure/procedure-read-only-repository";

export function getPublishedProceduresForMap(): Promise<
    readonly ProcedureMapPin[]
> {
    return procedureReadOnlyRepository.findAllForPublicMap();
}
