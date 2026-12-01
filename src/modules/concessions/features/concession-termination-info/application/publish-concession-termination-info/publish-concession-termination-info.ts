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
import type { Concession } from "../../../concession";
import type { ConcessionTerminationInfo } from "../../domain/concession-termination-info";
import { concessionTerminationInfoRepository } from "../../infrastructure/concession-termination-info-repository";

export async function publishConcessionTerminationInfo(
    terminationInfo: ConcessionTerminationInfo,
    concession: Concession,
    now = new Date(),
): Promise<Result> {
    const enrichedResult = concession.ensureNotAwaitingEnrichment();
    if (!enrichedResult.isSuccess) {
        return enrichedResult;
    }

    const publishResult = terminationInfo.publish(now);
    if (!publishResult.isSuccess) {
        return publishResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.concession,
        operationType:
            applicationLogOperationType.publishConcessionTerminationInfo,
    });

    const persisted = await executeInTransaction(async () => {
        if (
            !(await concessionTerminationInfoRepository.updateIfUnchanged(
                terminationInfo,
            ))
        ) {
            return false;
        }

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
