import "server-only";

import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { logger } from "@/building-blocks/infrastructure/logging";
// Imported by file path rather than the opening-decision barrel: that feature
// already depends on the procedure feature, so routing this back-edge through
// its index would make the feature dependency graph cyclic.
import { deleteProcedureOpeningDecision } from "../../../opening-decision/application/delete-procedure-opening-decision/delete-procedure-opening-decision";
// Imported by file path rather than the procedure-documents barrel: that
// feature already depends on the procedure feature, so routing this back-edge
// through its index would make the feature dependency graph cyclic. The
// function is procedureId-scoped, not amendment-specific despite its name —
// discard-procedure-amendment.ts is its other caller.
import { deleteProcedureDocuments } from "../../../procedure-documents/application/delete-procedure-documents/delete-procedure-documents";
// Imported by file path rather than the procedure-publication barrel for the
// same cyclic-dependency reason. createProcedurePublication has no status
// gate, so a plain Draft procedure can already own a publication (its
// in-progress or abandoned corrigendum) before this sweep ever sees it.
import {
    deleteProcedurePublications,
    loadDiscardableProcedurePublications,
} from "../../../procedure-publication/application/discard-procedure-publications/discard-procedure-publications";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureBatchRepository } from "../../infrastructure/procedure-batch-repository";
import { procedureRepository } from "../../infrastructure/procedure-repository";

const RETENTION_DAYS = 30;

export type SweepDeletedProceduresSummary = {
    readonly hardDeletedCount: number;
};

// One tick hard-deletes every soft-deleted procedure old enough to purge for
// good — a plain draft or a repeat draft alike. Every row is isolated so one
// failure does not block the rest of the sweep; the tick is idempotent, so a
// row left behind by a failure is simply retried tomorrow.
export async function sweepDeletedProcedures(): Promise<SweepDeletedProceduresSummary> {
    const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000);
    const eligible = await procedureRepository.findDeletedBefore(cutoff);

    let hardDeletedCount = 0;

    for (const procedure of eligible) {
        try {
            const deleted = await hardDeleteEligibleProcedure(procedure.id);
            if (deleted) {
                hardDeletedCount++;
            }
        } catch (error) {
            logger.error(error, "procedures.hard-delete.failed", {
                procedureId: procedure.id,
            });
        }
    }

    return { hardDeletedCount };
}

// The per-row unit `sweepDeletedProcedures` isolates, exported so the race it
// guards against is directly testable. `findDeletedBefore`'s result is a
// snapshot the caller may still be holding by the time this row's turn comes,
// so status is re-read here under the row's own lock and checked again before
// anything is touched — a restore that landed in between refuses the whole
// row rather than letting a plain conditional delete on the parent leave it
// behind stripped of the children this then deletes. A procedure can already
// own a publication before ever leaving Draft, and every procedure gets an
// opening decision at creation regardless of status, so those — and both
// kinds' documents, and the blobs any of those leave unreferenced — are
// cleared in the very same transaction as the row delete: all are
// FK-restricted onto the procedure row, so the row delete would otherwise
// fail, and only one transaction keeps the two halves from drifting apart.
export async function hardDeleteEligibleProcedure(
    procedureId: string,
): Promise<boolean> {
    // A pure read validated up front, same as discard-procedure-amendment:
    // refuses once a publication has reached TED, which should be
    // unreachable for a row that stayed eligible to soft-delete in the first
    // place, but the sweep must not silently drop the row if it ever happens.
    // Run before the transaction opens, so a validation failure never opens
    // one.
    const discardablePublications =
        await loadDiscardableProcedurePublications(procedureId);
    if (!discardablePublications.isSuccess) {
        logger.error(
            discardablePublications.error,
            "procedures.hard-delete.publication-cleanup-blocked",
            { procedureId },
        );
        return false;
    }

    return executeInTransaction(async () => {
        const locked = await procedureRepository.findByIdForUpdate(procedureId);
        if (locked?.status !== ProcedureStatus.Deleted) {
            return false;
        }

        await deleteProcedurePublications(
            discardablePublications.value.publications,
        );
        await deleteProcedureOpeningDecision(procedureId);
        await deleteProcedureDocuments(procedureId);

        const deleted =
            await procedureRepository.hardDeleteIfDeleted(procedureId);
        if (deleted && locked.batchId) {
            await procedureBatchRepository.deleteIfEmptyAndOpen(locked.batchId);
        }

        return deleted;
    });
}
