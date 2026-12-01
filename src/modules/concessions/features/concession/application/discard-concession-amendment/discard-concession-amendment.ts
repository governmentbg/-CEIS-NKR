import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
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
import { deleteConcessionDocuments } from "../../../concession-documents/application/delete-concession-documents/delete-concession-documents";
import { deleteConcessionPublications } from "../../../concession-publication/application/delete-concession-publications/delete-concession-publications";
import type { Concession } from "../../domain/concession";
import { concessionRepository } from "../../infrastructure/concession-repository";

// Discards an amendment by deleting its copy, freeing the original to be amended
// again. The domain guard keeps this to a draft amendment only — never the live
// original, and never an amendment whose notice is already in the publication
// pipeline. Nothing cascades, so the order is the only one the foreign keys
// allow: the notice and its form, then the copied documents and their entries,
// then the amendment row.
export async function discardConcessionAmendmentUseCase(
    amendment: Concession,
): Promise<Result<{ originalConcessionId: string }>> {
    const discardableAmendment = amendment.ensureDiscardableAmendment();
    if (!discardableAmendment.isSuccess) {
        return discardableAmendment;
    }

    const { originalConcessionId } = discardableAmendment.value;

    const original = await concessionRepository.findById(originalConcessionId);
    if (!original) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    const originalResult = original.ensureAmendmentDiscardable();
    if (!originalResult.isSuccess) {
        return originalResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.concession,
        operationType: applicationLogOperationType.discardConcessionAmendment,
    });

    return executeInTransaction(async () => {
        await deleteConcessionPublications(amendment.id);
        await deleteConcessionDocuments(amendment.id);
        await concessionRepository.deleteAmendment(amendment.id);
        await writeLog({
            concessionId: originalConcessionId,
            amendmentId: amendment.id,
        });

        return success({ originalConcessionId });
    });
}
