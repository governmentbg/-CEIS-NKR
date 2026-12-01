import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import { reassignAmendmentDecision } from "../../../amendment-decision/application/reassign-amendment-decision/reassign-amendment-decision";
// Imported by file path rather than the sibling feature barrels: those features
// already depend on the procedure feature, so routing these back-edges through
// their indexes would make the feature dependency graph cyclic.
import {
    buildAmendmentProcedureDocumentMerge,
    saveAmendmentProcedureDocumentMerge,
} from "../../../procedure-documents/application/apply-amendment-procedure-documents/apply-amendment-procedure-documents";
import { reassignAmendmentCorrigendum } from "../../../procedure-publication/application/reassign-amendment-corrigendum/reassign-amendment-corrigendum";
import { procedureRepository } from "../../infrastructure/procedure-repository";

// Merges a published amendment back into its original once the amendment's
// corrigendum is confirmed published in TED (docs/adr/0002-procedure-
// amendments.md, "Apply-back"). In one transaction, in the exact order the
// onDelete: Restrict foreign keys force: copy the amendment's business fields
// onto the original in place, move the corrigendum and the signed
// amendment-decision onto the original (moves, not copies, so both join the
// original's permanent history), then delete the now-unreferenced amendment.
// Idempotent: a re-delivered published event finds the corrigendum already on
// the original (whose row is not an amendment) and is a no-op.
export async function applyProcedureAmendment(
    amendmentId: string,
): Promise<Result> {
    const amendment = await procedureRepository.findById(amendmentId);

    // Already applied back (the amendment row is gone) or never an amendment:
    // nothing to merge. The published-notice stamping runs in its own handler,
    // so skipping here keeps this reaction idempotent.
    if (!amendment?.isAmendment) {
        return success();
    }

    const originalId = amendment.amendmentOfProcedureId;
    if (originalId === null) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const original = await procedureRepository.findById(originalId);
    if (!original) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const statusBeforeApply = original.status;

    const applyResult = original.applyAmendment(amendment);
    if (!applyResult.isSuccess) {
        return applyResult;
    }

    // Reconciled before the transaction so a merge failure surfaces as a Result
    // without leaving the original half-applied, mirroring the field apply above.
    const documentMergeResult = await buildAmendmentProcedureDocumentMerge({
        amendmentProcedureId: amendment.id,
        originalProcedureId: original.id,
    });
    if (!documentMergeResult.isSuccess) {
        return documentMergeResult;
    }

    return executeInTransactionForResult(async () => {
        // 1. Business data onto the original, in place. Conditional on the status
        //    the original was loaded with: the write carries it back, so a
        //    termination that committed while this reaction was preparing would
        //    otherwise be silently undone and the dead procedure resurrected. A
        //    suspended original stays suspended. The handler retries the whole
        //    apply-back, which then reads the newer row and merges onto it.
        const originalUpdated = await procedureRepository.updateIfUnchanged(
            original,
            { status: statusBeforeApply },
        );
        if (!originalUpdated) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    str.procedures.errors.amendmentOriginalChangedDuringApply,
            });
        }

        // 2. Move the signed amendment-decision (with the documents it owns) onto
        //    the original — a move, not a delete, so the original keeps it as
        //    permanent history and accumulates every applied decision. This also
        //    frees the amendment procedure row the decision FK-restricts.
        const { amendmentDecisionId } = await reassignAmendmentDecision({
            amendmentId: amendment.id,
            targetProcedureId: original.id,
        });

        // 3. Move the corrigendum (with its form data and stamped identity) onto
        //    the original, linked to the decision that ordered it.
        const corrigendumResult = await reassignAmendmentCorrigendum({
            amendmentId: amendment.id,
            targetProcedureId: original.id,
            amendmentDecisionId,
        });
        if (!corrigendumResult.isSuccess) {
            return corrigendumResult;
        }

        // 4. Merge the amendment's edited documents onto the original — updated
        //    originals in place, documents added inside the amendment re-parented
        //    onto the original, leftover copies deleted — before the amendment row
        //    is removed (the ProcedureDocument FK is onDelete: Restrict).
        await saveAmendmentProcedureDocumentMerge({
            merge: documentMergeResult.value,
            amendmentProcedureId: amendment.id,
            originalProcedureId: original.id,
        });

        // 5. Delete the amendment, now free of its owned publication, its
        //    decision, and its documents.
        await procedureRepository.deleteAmendment(amendment.id);

        return success();
    });
}
