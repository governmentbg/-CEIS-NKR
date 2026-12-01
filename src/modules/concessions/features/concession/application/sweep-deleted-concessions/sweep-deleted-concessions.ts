import "server-only";

import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { logger } from "@/building-blocks/infrastructure/logging";
// Imported by file path rather than the sibling feature barrels: those features
// already depend on the concession feature, so routing these back-edges through
// their indexes would make the feature dependency graph cyclic.
// createConcessionPublication has no status gate, so a plain Draft concession
// can already own a publication (its in-progress or abandoned award notice)
// before this sweep ever sees it.
import { deleteConcessionDocuments } from "../../../concession-documents/application/delete-concession-documents/delete-concession-documents";
import { deleteConcessionPublications } from "../../../concession-publication/application/delete-concession-publications/delete-concession-publications";
import { deleteConcessionSubcontracting } from "../../../concession-subcontractors/application/delete-concession-subcontracting/delete-concession-subcontracting";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionRepository } from "../../infrastructure/concession-repository";

const RETENTION_DAYS = 30;

export type SweepDeletedConcessionsSummary = {
    readonly hardDeletedCount: number;
};

// One tick hard-deletes every soft-deleted concession old enough to purge for
// good. Every row is isolated in its own try/catch so one failure does not
// block the rest of the sweep; the tick is idempotent, so a row left behind by
// a failure is simply retried tomorrow.
export async function sweepDeletedConcessions(): Promise<SweepDeletedConcessionsSummary> {
    const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000);
    const eligible = await concessionRepository.findDeletedBefore(cutoff);

    let hardDeletedCount = 0;

    for (const concession of eligible) {
        try {
            const deleted = await hardDeleteEligibleConcession(concession.id);
            if (deleted) {
                hardDeletedCount++;
            }
        } catch (error) {
            logger.error(error, "concessions.hard-delete.failed", {
                concessionId: concession.id,
            });
        }
    }

    return { hardDeletedCount };
}

// The per-row unit `sweepDeletedConcessions` isolates, exported so the race it
// guards against is directly testable. `findDeletedBefore`'s result is a
// snapshot the caller may still be holding by the time this row's turn comes,
// so status is re-read here under the row's own lock and checked again before
// anything is touched — a restore that landed in between refuses the whole
// row rather than letting a plain conditional delete on the parent leave it
// behind stripped of the children this then deletes. Each row's publications,
// documents (and their now-unreferenced blobs) and subcontracting data,
// contracts included, are cleared in the very same transaction as the row
// delete — ConcessionPublication, ConcessionDocument, ConcessionSubcontracting
// and ConcessionSubcontractingContract are all RESTRICT onto Concession, so the row delete
// would otherwise fail, and only one transaction keeps the two halves from
// drifting apart.
export async function hardDeleteEligibleConcession(
    concessionId: string,
): Promise<boolean> {
    return executeInTransaction(async () => {
        const locked =
            await concessionRepository.findByIdForUpdate(concessionId);
        if (locked?.status !== ConcessionStatus.Deleted) {
            return false;
        }

        await deleteConcessionPublications(concessionId);
        await deleteConcessionDocuments(concessionId);
        await deleteConcessionSubcontracting(concessionId);

        return concessionRepository.hardDeleteIfDeleted(concessionId);
    });
}
