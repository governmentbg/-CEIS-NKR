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
import type { Procedure } from "../../domain/procedure";
import { procedureRepository } from "../../infrastructure/procedure-repository";

// Soft-deletes a draft: still a draft, never an amendment (see
// `Procedure.ensureDeletable`; a repeat draft is a plain draft as far as this
// is concerned). Compare-and-set on the status the caller loaded the procedure
// with, so a concurrent transition — an edit that begins publication, say —
// loses the row it changed under this write instead of being silently
// overwritten.
export async function deleteProcedure(
    procedure: Procedure,
    deletedAt: Date = new Date(),
): Promise<Result> {
    const statusBeforeDelete = procedure.status;

    const deleteResult = procedure.delete({ deletedAt });
    if (!deleteResult.isSuccess) {
        return deleteResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType: applicationLogOperationType.deleteProcedure,
    });

    const updated = await executeInTransaction(async () => {
        const procedureUpdated = await procedureRepository.updateIfUnchanged(
            procedure,
            { status: statusBeforeDelete },
        );
        if (!procedureUpdated) {
            return false;
        }

        await writeLog({ procedureId: procedure.id });

        return true;
    });

    if (!updated) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.procedures.errors.notInDraftStatus,
        });
    }

    return success();
}
