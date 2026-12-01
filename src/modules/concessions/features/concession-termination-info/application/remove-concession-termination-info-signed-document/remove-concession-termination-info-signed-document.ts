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

export async function removeConcessionTerminationInfoSignedDocument(
    terminationInfo: ConcessionTerminationInfo,
): Promise<Result> {
    const removeResult = terminationInfo.removeSignedDocument();
    if (!removeResult.isSuccess) {
        return removeResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.concession,
        operationType:
            applicationLogOperationType.removeConcessionTerminationInfoSignedDocument,
    });

    const persisted = await executeInTransaction(async () => {
        if (
            !(await concessionTerminationInfoRepository.updateIfUnchanged(
                terminationInfo,
            ))
        ) {
            return false;
        }

        await documentService.deleteById(removeResult.value.detachedDocumentId);

        await writeLog({
            concessionId: terminationInfo.concessionId,
            terminationInfoId: terminationInfo.id,
        });

        return true;
    });
    if (!persisted) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.concessions.errors.invalidStatusTransition,
        });
    }

    return success();
}
