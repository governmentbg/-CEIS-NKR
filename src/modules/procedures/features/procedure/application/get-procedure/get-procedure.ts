import "server-only";

import { cache } from "react";

import type { Procedure } from "../../domain/procedure";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureRepository } from "../../infrastructure/procedure-repository";

// Deduped per request: auth (canManageProcedure) and the page/view loaders each
// resolve the same procedure, so without this the identical row is fetched
// multiple times in one render. A soft-deleted draft is gone as far as every
// caller is concerned — the same "not found" as a row that never existed —
// enforced here once instead of at each call site.
export const getProcedure = cache(
    async (procedureId: string): Promise<Procedure | null> => {
        const procedure = await procedureRepository.findById(procedureId);
        return procedure?.status === ProcedureStatus.Deleted ? null : procedure;
    },
);
