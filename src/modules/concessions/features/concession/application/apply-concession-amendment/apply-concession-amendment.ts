import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    applicationLogActorContext,
    applicationLogModuleType,
    applicationLogOperationType,
    logCurrentUserOperation,
} from "@/building-blocks/application-log";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
// Imported by file path rather than the sibling feature barrels: those features
// already depend on the concession feature, so routing these back-edges through
// their indexes would make the feature dependency graph cyclic.
import {
    buildAmendmentConcessionDocumentMerge,
    saveAmendmentConcessionDocumentMerge,
} from "../../../concession-documents/application/apply-amendment-concession-documents/apply-amendment-concession-documents";
import { reassignAmendmentConcessionNotice } from "../../../concession-publication/application/reassign-amendment-concession-notice/reassign-amendment-concession-notice";
import { concessionRepository } from "../../infrastructure/concession-repository";

// Merges a published amendment back into its original once the amendment notice
// is confirmed published (docs/adr/0012-concession-amendments.md, "Apply-back").
// One transaction, in the exact order the onDelete: Restrict foreign keys force:
// the amendment's business fields onto the original in place, the notice moved
// onto the original (a move, not a copy, so it joins the original's permanent
// history), the documents merged, then the now-unreferenced amendment deleted.
//
// The original stays OPEN throughout: nothing mints, and publicationNumber and
// publishedAt are untouched.
//
// Idempotent: a redelivered published event finds no amendment row and returns
// success. The published-notice stamping runs in its own handler, so skipping
// here does not skip that.
export async function applyConcessionAmendment(
    amendmentId: string,
): Promise<Result> {
    const amendment = await concessionRepository.findById(amendmentId);

    if (!amendment?.isAmendment) {
        return success();
    }

    const originalId = amendment.amendmentOfConcessionId;
    if (originalId === null) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    const original = await concessionRepository.findById(originalId);
    if (!original) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    const statusBeforeApply = original.status;

    const applyResult = original.applyAmendment(amendment, new Date());
    if (!applyResult.isSuccess) {
        return applyResult;
    }

    // Reconciled before the transaction so a merge failure surfaces as a Result
    // without leaving the original half-applied, mirroring the field apply above.
    const documentMergeResult = await buildAmendmentConcessionDocumentMerge({
        amendmentConcessionId: amendment.id,
        originalConcessionId: original.id,
        law: original.law,
    });
    if (!documentMergeResult.isSuccess) {
        return documentMergeResult;
    }

    return executeInTransaction(async () => {
        // 1. Business data onto the original, in place. Conditional on the status
        //    the original was loaded with: the write carries that status back, so
        //    a termination that committed while this reaction was preparing would
        //    otherwise be silently undone and the dead register entry resurrected.
        //    The handler retries the whole apply-back, which then reads the newer
        //    status and merges onto it.
        const originalUpdated = await concessionRepository.updateIfUnchanged(
            original,
            statusBeforeApply,
        );
        if (!originalUpdated) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    str.concessions.errors.amendmentOriginalChangedDuringApply,
            });
        }

        // 2. Move the amendment notice (with its form data and stamped identity)
        //    onto the original. No uniqueness collision: the partial unique index
        //    bounds only the award notice.
        await reassignAmendmentConcessionNotice({
            amendmentId: amendment.id,
            targetConcessionId: original.id,
        });

        // 3. Merge the amendment's edited documents onto the original — updated
        //    originals in place, documents added inside the amendment re-parented,
        //    leftover copies deleted — before the amendment row is removed (the
        //    ConcessionDocument FK is onDelete: Restrict).
        await saveAmendmentConcessionDocumentMerge({
            merge: documentMergeResult.value,
            amendmentConcessionId: amendment.id,
            originalConcessionId: original.id,
        });

        // 4. Delete the amendment, now free of its publication and its documents.
        await concessionRepository.deleteAmendment(amendment.id);

        await logApplyToOriginalAuditTrail({
            actorUserId: amendment.updatedByUserId ?? null,
            concessionId: original.id,
            amendmentId: amendment.id,
        });

        return success();
    });
}

// The merge runs in the worker, where there is no request session to read an
// actor from, so it is attributed to whoever last wrote the amendment — the
// operator who submitted it for publication, which is the act this merge
// completes. An amendment with no recorded author is logged as nothing rather
// than failing the merge: the audit entry is a record of the operation, not a
// precondition for it.
async function logApplyToOriginalAuditTrail(input: {
    readonly actorUserId: string | null;
    readonly concessionId: string;
    readonly amendmentId: string;
}): Promise<void> {
    if (input.actorUserId === null) {
        return;
    }

    await applicationLogActorContext.runWithActor(
        { userId: input.actorUserId, ipAddress: null },
        () =>
            logCurrentUserOperation({
                moduleType: applicationLogModuleType.concession,
                operationType:
                    applicationLogOperationType.applyConcessionAmendment,
                context: {
                    concessionId: input.concessionId,
                    amendmentId: input.amendmentId,
                },
            }),
    );
}
