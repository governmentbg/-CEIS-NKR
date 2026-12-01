import "server-only";

import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { type Result, success } from "@/building-blocks/domain/result";
import {
    executeInTransactionForResult,
    isUniqueConstraintViolation,
} from "@/building-blocks/infrastructure/database";
import {
    ProcedureBatchClosingReport,
    type ProcedureBatchClosingReportAnswers,
} from "../../domain/procedure-batch-closing-report";
import { procedureBatchClosingReportRepository } from "../../infrastructure/procedure-batch-closing-report-repository";
import { ensureClosingReportEditable } from "../closing-report-editability";
import type { ProcedureBatchClosingReportScope } from "../closing-report-source";

export interface SaveProcedureBatchClosingReportUseCaseInput {
    readonly scope: ProcedureBatchClosingReportScope;
    readonly answers: ProcedureBatchClosingReportAnswers;
}

type WriteLog = Awaited<ReturnType<typeof prepareCurrentUserOperationLog>>;

// Saves the draft report of a file, creating it on the first save. Only the
// latest procedure's batch page edits it, and only while the file is open and
// ready to close. The report row lock orders a save against a close, so a save
// either lands before the report is submitted or is refused by it.
export async function saveProcedureBatchClosingReportUseCase({
    scope,
    answers,
}: SaveProcedureBatchClosingReportUseCaseInput): Promise<Result> {
    const editableResult = ensureClosingReportEditable(scope);
    if (!editableResult.isSuccess) {
        return editableResult;
    }

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedure,
        operationType:
            applicationLogOperationType.saveProcedureBatchClosingReport,
    });

    try {
        return await saveReport(scope.batch.id, answers, writeLog);
    } catch (error) {
        // No report row exists to lock before the first save, so two first
        // saves can both try to create one; the loser retries and, finding the
        // winner's report, updates it instead.
        if (isUniqueConstraintViolation(error)) {
            return saveReport(scope.batch.id, answers, writeLog);
        }

        throw error;
    }
}

function saveReport(
    batchId: string,
    answers: ProcedureBatchClosingReportAnswers,
    writeLog: WriteLog,
): Promise<Result> {
    return executeInTransactionForResult(async () => {
        const existing =
            await procedureBatchClosingReportRepository.findByBatchIdForUpdate(
                batchId,
            );

        if (existing) {
            const updateResult = existing.updateAnswers(answers);
            if (!updateResult.isSuccess) {
                return updateResult;
            }

            await procedureBatchClosingReportRepository.update(existing);
            await writeLog({ batchId, reportId: existing.id });

            return success();
        }

        const createResult = ProcedureBatchClosingReport.create({
            batchId,
            answers,
        });
        if (!createResult.isSuccess) {
            return createResult;
        }

        const { report } = createResult.value;
        await procedureBatchClosingReportRepository.create(report);
        await writeLog({ batchId, reportId: report.id });

        return success();
    });
}
