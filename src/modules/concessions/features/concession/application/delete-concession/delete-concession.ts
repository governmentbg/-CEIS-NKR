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
import type { Concession } from "../../domain/concession";
import { concessionRepository } from "../../infrastructure/concession-repository";

// Soft-deletes a draft: still a draft, never an amendment, never one a
// completed procedure produced (see `Concession.ensureDeletable`).
// Compare-and-set on the status the caller loaded the concession with, so a
// concurrent transition — an edit that begins publication, say — loses the
// row it changed under this write instead of being silently overwritten.
export async function deleteConcession(
    concession: Concession,
    deletedAt: Date = new Date(),
): Promise<Result> {
    const statusBeforeDelete = concession.status;

    const deleteResult = concession.delete({ deletedAt });
    if (!deleteResult.isSuccess) {
        return deleteResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.concession,
        operationType: applicationLogOperationType.deleteConcession,
    });

    const updated = await executeInTransaction(async () => {
        const concessionUpdated = await concessionRepository.updateIfUnchanged(
            concession,
            statusBeforeDelete,
        );
        if (!concessionUpdated) {
            return false;
        }

        await writeLog({ concessionId: concession.id });

        return true;
    });

    if (!updated) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.concessions.errors.notInDraftStatus,
        });
    }

    return success();
}
