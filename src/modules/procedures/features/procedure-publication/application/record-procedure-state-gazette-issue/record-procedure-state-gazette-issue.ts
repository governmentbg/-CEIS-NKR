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
import { procedurePublicationRepository } from "../../infrastructure/procedure-publication-repository";

export interface RecordProcedureStateGazetteIssueCommand {
    readonly procedurePublicationId: string;
    readonly stateGazetteIssueNumber: string;
    readonly stateGazetteIssueDate: Date | null;
}

// The row is locked so two officers recording at once cannot both stamp it.
export async function recordProcedureStateGazetteIssue({
    procedurePublicationId,
    stateGazetteIssueNumber,
    stateGazetteIssueDate,
}: RecordProcedureStateGazetteIssueCommand): Promise<Result> {
    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType: applicationLogOperationType.recordProcedureGazetteIssue,
    });

    return executeInTransactionForResult(async () => {
        const lockedPublication =
            await procedurePublicationRepository.findByIdForUpdate(
                procedurePublicationId,
            );
        if (!lockedPublication) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.procedures.errors.notFound,
            });
        }

        const recordResult = lockedPublication.recordDeferredStateGazetteIssue({
            stateGazetteIssueNumber,
            stateGazetteIssueDate,
        });
        if (!recordResult.isSuccess) {
            return recordResult;
        }

        await procedurePublicationRepository.stampStateGazetteIssue(
            lockedPublication,
        );

        await writeLog({
            procedureId: lockedPublication.procedureId,
            procedurePublicationId,
            stateGazetteIssueNumber: lockedPublication.stateGazetteIssueNumber,
        });

        return success();
    });
}
