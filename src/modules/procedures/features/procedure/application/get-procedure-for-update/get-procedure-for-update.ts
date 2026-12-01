import "server-only";

import type { Procedure } from "../../domain/procedure";
import { procedureRepository } from "../../infrastructure/procedure-repository";

// The procedure feature's read boundary for a caller about to decide a state
// transition inside its own transaction. Unlike getProcedure it is never
// memoized per request, and it takes the row's lock, so the state it returns
// cannot be moved under the caller before the commit.
export async function getProcedureForUpdate(
    procedureId: string,
): Promise<Procedure | null> {
    return await procedureRepository.findByIdForUpdate(procedureId);
}
