import "server-only";

import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { deleteAmendmentDecision } from "../../../amendment-decision/application/delete-amendment-decision/delete-amendment-decision";
// Imported by file path rather than the sibling feature barrels: those features
// already depend on the procedure feature, so routing these back-edges through
// their indexes would make the feature dependency graph cyclic.
import { deleteProcedureDocuments } from "../../../procedure-documents/application/delete-procedure-documents/delete-procedure-documents";
import {
    deleteProcedurePublications,
    loadDiscardableProcedurePublications,
} from "../../../procedure-publication/application/discard-procedure-publications/discard-procedure-publications";
import type { Procedure } from "../../domain/procedure";
import { procedureRepository } from "../../infrastructure/procedure-repository";

// Discards an amendment by deleting its copy, freeing the original to start a
// new one. The domain guard keeps this to a draft amendment only — never the
// live original, and never an amendment whose corrigendum is already being
// published. The amendment's own publications (a corrigendum draft) FK-restrict
// the procedure row, so they are validated as discardable up front — refusing
// once one has reached TED — then deleted together with the procedure row in one
// transaction.
export async function discardProcedureAmendmentUseCase(
    amendment: Procedure,
): Promise<Result<{ originalProcedureId: string }>> {
    const discardableAmendment = amendment.ensureDiscardableAmendment();
    if (!discardableAmendment.isSuccess) {
        return discardableAmendment;
    }

    const { originalProcedureId } = discardableAmendment.value;

    const discardable = await loadDiscardableProcedurePublications(
        amendment.id,
    );
    if (!discardable.isSuccess) {
        return discardable;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType: applicationLogOperationType.discardProcedureAmendment,
    });

    return executeInTransaction(async () => {
        await deleteProcedurePublications(discardable.value.publications);
        // The amendment-decision (and any generated documents) FK-restrict the
        // amendment procedure row, so they must be removed before it.
        await deleteAmendmentDecision(amendment.id);
        // The amendment's copied documents (and their entries) FK-restrict the
        // procedure row, so they are deleted before it, in the same transaction.
        await deleteProcedureDocuments(amendment.id);
        await procedureRepository.deleteAmendment(amendment.id);
        await writeLog({
            procedureId: originalProcedureId,
            amendmentId: amendment.id,
        });

        return success({ originalProcedureId });
    });
}
