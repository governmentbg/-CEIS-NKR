import "server-only";

import type {
    PubliclyVisibleProcedureCriteria,
    PubliclyVisibleProcedureDto,
} from "../../infrastructure/models/procedure-read-models";
import { procedureReadOnlyRepository } from "../../infrastructure/procedure-read-only-repository";

export type {
    ConcessionKindFilter,
    PubliclyVisibleProcedureCriteria,
    PubliclyVisibleProcedureDto,
} from "../../infrastructure/models/procedure-read-models";

export function findPubliclyVisibleProcedures(
    criteria: PubliclyVisibleProcedureCriteria,
): Promise<readonly PubliclyVisibleProcedureDto[]> {
    return procedureReadOnlyRepository.findPubliclyVisible(criteria);
}
