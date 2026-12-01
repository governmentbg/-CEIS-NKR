import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { documentService } from "@/building-blocks/document";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import type { ConcessionTerminationInfo } from "../../domain/concession-termination-info";
import { concessionTerminationInfoRepository } from "../../infrastructure/concession-termination-info-repository";

// Every generated version, the signed file and any upload never attached carry
// the record's id as their scope, so they are resolved by it and deleted with
// the record that ties them to anything.
export async function deleteConcessionTerminationInfo(
    terminationInfo: ConcessionTerminationInfo,
): Promise<Result> {
    const deletableResult = terminationInfo.ensureDeletable();
    if (!deletableResult.isSuccess) {
        return deletableResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.concession,
        operationType:
            applicationLogOperationType.deleteConcessionTerminationInfo,
    });

    return await executeInTransaction(async () => {
        const locked =
            await concessionTerminationInfoRepository.findByIdForUpdate(
                terminationInfo.id,
            );
        if (!locked) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.concessions.errors.notFound,
            });
        }

        const lockedDeletableResult = locked.ensureDeletable();
        if (!lockedDeletableResult.isSuccess) {
            return lockedDeletableResult;
        }

        await concessionTerminationInfoRepository.deleteWithDocuments(
            locked.id,
        );

        const documentIds = await documentService.findIdsByScopeId(locked.id);
        for (const documentId of documentIds) {
            await documentService.deleteById(documentId);
        }

        await writeLog({
            concessionId: locked.concessionId,
            terminationInfoId: locked.id,
        });

        return success();
    });
}
