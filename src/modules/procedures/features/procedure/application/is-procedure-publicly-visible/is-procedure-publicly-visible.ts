import "server-only";

import { procedureReadOnlyRepository } from "../../infrastructure/procedure-read-only-repository";

export function isProcedurePubliclyVisible(
    procedureId: string,
): Promise<boolean> {
    return procedureReadOnlyRepository.isPubliclyVisible(procedureId);
}
