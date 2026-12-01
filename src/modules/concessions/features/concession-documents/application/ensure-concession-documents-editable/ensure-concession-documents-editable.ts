import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { type Concession, ConcessionStatus } from "../../../concession";
// Imported by file path rather than the concession feature's barrel: that
// feature's use cases import this one, so routing the amendment lookup through
// its index would make the feature dependency graph cyclic.
import { concessionRepository } from "../../../concession/infrastructure/concession-repository";
import type { ConcessionDocument } from "../../domain/concession-document";
import {
    ConcessionDocumentType,
    isAmendmentConcessionDocumentType,
    isTerminationConcessionDocumentType,
} from "../../domain/concession-document-type";
import { concessionDocumentRepository } from "../../infrastructure/concession-document-repository";

export async function ensureConcessionDocumentsEditable(
    concession: Concession,
    type: ConcessionDocumentType,
): Promise<Result> {
    const enrichedResult = concession.ensureNotAwaitingEnrichment();
    if (!enrichedResult.isSuccess) {
        return enrichedResult;
    }

    return ensureConcessionDocumentsEditableIgnoringEnrichment(
        concession,
        type,
    );
}

// Re-runs the check under the concession's row lock — the lock
// create-concession-amendment and terminate-concession hold while they decide —
// so an amendment or a termination committed after the unlocked check is seen
// before the write. Call it inside the write's transaction, which holds the lock
// until the write commits.
export async function ensureConcessionDocumentsEditableUnderLock(
    concessionId: string,
    type: ConcessionDocumentType,
): Promise<Result> {
    const lockedConcession =
        await concessionRepository.findByIdForUpdate(concessionId);
    if (!lockedConcession) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    return ensureConcessionDocumentsEditable(lockedConcession, type);
}

// Every document write takes the same lock, so the document reloaded after it
// is what the previous write committed. A write applied to the caller's earlier
// snapshot would put back a status or description that write changed.
export async function findConcessionDocumentEditableUnderLock(
    concessionDocument: ConcessionDocument,
): Promise<Result<ConcessionDocument>> {
    const editableResult = await ensureConcessionDocumentsEditableUnderLock(
        concessionDocument.concessionId,
        concessionDocument.type,
    );
    if (!editableResult.isSuccess) {
        return editableResult;
    }

    const lockedDocument = await concessionDocumentRepository.findById(
        concessionDocument.id,
    );
    if (!lockedDocument) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.documentNotFound,
        });
    }

    return success(lockedDocument);
}

// The documents page renders the actions a pending enrichment blocks, disabled
// with the reason, so it asks what would be allowed once the record is enriched.
export async function ensureConcessionDocumentsEditableIgnoringEnrichment(
    concession: Concession,
    type: ConcessionDocumentType,
): Promise<Result> {
    // A working copy has nothing to terminate, and it never reaches OPEN, so the
    // status check states the refusal without a keyword of its own.
    if (isTerminationConcessionDocumentType(type)) {
        return concession.isAmendment
            ? concession.ensureInOpenStatus()
            : ensureNotAmendedThen(concession, () =>
                  concession.ensureInOpenStatus(),
              );
    }

    // The amendment types exist only inside an amendment. On the original they
    // are the read-only record of what an applied amendment changed.
    if (isAmendmentConcessionDocumentType(type) && !concession.isAmendment) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.concessions.errors.notAnAmendment,
        });
    }

    if (concession.isAmendment) {
        return concession.ensureInDraftStatus();
    }

    return ensureNotAmendedThen(concession, () =>
        type === ConcessionDocumentType.Other &&
        concession.status === ConcessionStatus.Open
            ? success()
            : concession.ensureInDraftStatus(),
    );
}

// An original with an unapplied amendment is frozen outright. The types still
// editable on an `OPEN` original are «Друг документ», which the amendment copies
// and would otherwise diverge from, and the three termination ones, which are
// neither copied into the amendment nor creatable inside it — those are frozen
// for legibility: while an amendment exists the original is frozen, basic data,
// documents and termination alike, with no exception to remember — and it
// closes a state that has no explanation: a termination act attached to a
// concession that cannot be terminated until the amendment resolves.
async function ensureNotAmendedThen(
    concession: Concession,
    check: () => Result,
): Promise<Result> {
    const amendment = await concessionRepository.findAmendmentByOriginalId(
        concession.id,
    );

    if (amendment) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.concessions.errors.concessionDocumentsLockedByAmendment,
        });
    }

    return check();
}
