import "server-only";

import { cache } from "react";

import type { Concession } from "../../domain/concession";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionRepository } from "../../infrastructure/concession-repository";

// Deduped per request: auth (canManageConcession) and the page/view loaders each
// resolve the same concession, so without this the identical row is fetched
// multiple times in one render. A soft-deleted draft is gone as far as every
// caller is concerned — the same "not found" as a row that never existed —
// enforced here once instead of at each call site.
export const getConcession = cache(
    async (concessionId: string): Promise<Concession | null> => {
        const concession = await concessionRepository.findById(concessionId);
        return concession?.status === ConcessionStatus.Deleted
            ? null
            : concession;
    },
);
