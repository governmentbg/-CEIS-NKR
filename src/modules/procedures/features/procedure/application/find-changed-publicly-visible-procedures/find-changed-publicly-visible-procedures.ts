import "server-only";

import type { PubliclyVisibleProcedureDto } from "../../infrastructure/models/procedure-read-models";
import { procedureReadOnlyRepository } from "../../infrastructure/procedure-read-only-repository";

export function findChangedPubliclyVisibleProcedures(
    procedureIds: readonly string[],
    updatedFrom: Date,
    updatedBefore: Date,
): Promise<readonly PubliclyVisibleProcedureDto[]> {
    return procedureReadOnlyRepository.findChangedPubliclyVisible(
        procedureIds,
        updatedFrom,
        updatedBefore,
    );
}
