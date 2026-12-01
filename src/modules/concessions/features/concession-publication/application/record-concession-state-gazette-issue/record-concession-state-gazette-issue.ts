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
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import { concessionPublicationRepository } from "../../infrastructure/concession-publication-repository";

export interface RecordConcessionStateGazetteIssueCommand {
    readonly concessionPublicationId: string;
    readonly stateGazetteIssueNumber: string;
    readonly stateGazetteIssueDate: Date | null;
}

// The row is locked so two officers recording at once cannot both stamp it.
export async function recordConcessionStateGazetteIssue({
    concessionPublicationId,
    stateGazetteIssueNumber,
    stateGazetteIssueDate,
}: RecordConcessionStateGazetteIssueCommand): Promise<Result> {
    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.concession,
        operationType: applicationLogOperationType.recordConcessionGazetteIssue,
    });

    return executeInTransactionForResult(async () => {
        const lockedPublication =
            await concessionPublicationRepository.findByIdForUpdate(
                concessionPublicationId,
            );
        if (!lockedPublication) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.concessions.errors.notFound,
            });
        }

        const recordResult = lockedPublication.recordDeferredStateGazetteIssue({
            stateGazetteIssueNumber,
            stateGazetteIssueDate,
        });
        if (!recordResult.isSuccess) {
            return recordResult;
        }

        await concessionPublicationRepository.stampStateGazetteIssue(
            lockedPublication,
        );

        await writeLog({
            concessionId: lockedPublication.concessionId,
            concessionPublicationId: lockedPublication.id,
            stateGazetteIssueNumber: lockedPublication.stateGazetteIssueNumber,
        });

        return success();
    });
}
