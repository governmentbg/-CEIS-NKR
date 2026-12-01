import "server-only";

import type { PubliclyVisibleProcedureDto } from "../../infrastructure/models/procedure-read-models";
import { procedureReadOnlyRepository } from "../../infrastructure/procedure-read-only-repository";

export function getPubliclyVisibleProcedure(
    procedureId: string,
): Promise<PubliclyVisibleProcedureDto | null> {
    return procedureReadOnlyRepository.findPubliclyVisibleById(procedureId);
}
