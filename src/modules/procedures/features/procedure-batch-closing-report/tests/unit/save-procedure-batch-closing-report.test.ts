import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { str } from "@/building-blocks/application/localization";
import * as applicationLog from "@/building-blocks/application-log";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import * as database from "@/building-blocks/infrastructure/database";
import { Prisma } from "@/generated/prisma/client";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { ProcedureBatchStatus } from "../../../procedure";
import type {
    ClosingReportSource,
    ProcedureBatchClosingReportScope,
} from "../../application/closing-report-source";
import { saveProcedureBatchClosingReportUseCase } from "../../application/save-procedure-batch-closing-report/save-procedure-batch-closing-report";
import { ProcedureBatchClosingReportStatus } from "../../domain/closing-report-options";
import {
    emptyClosingReportAnswers,
    type ProcedureBatchClosingReport,
} from "../../domain/procedure-batch-closing-report";
import { procedureBatchClosingReportRepository } from "../../infrastructure/procedure-batch-closing-report-repository";
import {
    buildReport,
    completedOpenProcedureContext,
    completeOpenProcedureAnswers,
    reportBatchId,
} from "./closing-report-fixtures";

const scope: ProcedureBatchClosingReportScope = {
    batch: {
        id: reportBatchId,
        status: ProcedureBatchStatus.Open,
    } as ProcedureBatchClosingReportScope["batch"],
    source: {
        context: completedOpenProcedureContext,
    } as ClosingReportSource,
    isLatestProcedure: true,
};

const writeLogMock = vi.fn();
let findLockedReportMock: MockInstance<
    typeof procedureBatchClosingReportRepository.findByBatchIdForUpdate
>;
let createReportMock: MockInstance<
    typeof procedureBatchClosingReportRepository.create
>;
let updateReportMock: MockInstance<
    typeof procedureBatchClosingReportRepository.update
>;

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(
        applicationLog,
        "prepareCurrentUserOperationLog",
    ).mockResolvedValue(writeLogMock);
    vi.spyOn(database, "executeInTransactionForResult").mockImplementation(
        async (operation) => operation(),
    );
    findLockedReportMock = vi
        .spyOn(procedureBatchClosingReportRepository, "findByBatchIdForUpdate")
        .mockResolvedValue(null);
    createReportMock = vi
        .spyOn(procedureBatchClosingReportRepository, "create")
        .mockResolvedValue(undefined);
    updateReportMock = vi
        .spyOn(procedureBatchClosingReportRepository, "update")
        .mockResolvedValue(undefined);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("saveProcedureBatchClosingReportUseCase", () => {
    describe("success", () => {
        it("creates the file's report on the first save and logs it", async () => {
            // Arrange
            const answers = completeOpenProcedureAnswers;

            // Act
            const result = await saveProcedureBatchClosingReportUseCase({
                scope,
                answers,
            });

            // Assert
            expectSuccessResult(result);
            const created = createReportMock.mock.calls[0]?.[0] as
                | ProcedureBatchClosingReport
                | undefined;
            expect(created?.batchId).toBe(reportBatchId);
            expect(created?.status).toBe(
                ProcedureBatchClosingReportStatus.Draft,
            );
            expect(created?.answers).toEqual(answers);
            expect(updateReportMock).not.toHaveBeenCalled();
            expect(writeLogMock).toHaveBeenCalledWith({
                batchId: reportBatchId,
                reportId: created?.id,
            });
        });

        it("updates the existing draft", async () => {
            // Arrange
            const existing = buildReport(emptyClosingReportAnswers);
            findLockedReportMock.mockResolvedValue(existing);

            // Act
            const result = await saveProcedureBatchClosingReportUseCase({
                scope,
                answers: completeOpenProcedureAnswers,
            });

            // Assert
            expectSuccessResult(result);
            expect(existing.answers).toEqual(completeOpenProcedureAnswers);
            expect(updateReportMock).toHaveBeenCalledWith(existing);
            expect(createReportMock).not.toHaveBeenCalled();
            expect(writeLogMock).toHaveBeenCalledWith({
                batchId: reportBatchId,
                reportId: existing.id,
            });
        });

        it("updates the report a concurrent first save created", async () => {
            // Arrange
            const concurrentReport = buildReport(emptyClosingReportAnswers);
            findLockedReportMock
                .mockResolvedValueOnce(null)
                .mockResolvedValueOnce(concurrentReport);
            createReportMock.mockRejectedValueOnce(
                new Prisma.PrismaClientKnownRequestError(
                    "Unique constraint failed on the fields: (`batchId`)",
                    { code: "P2002", clientVersion: "test" },
                ),
            );

            // Act
            const result = await saveProcedureBatchClosingReportUseCase({
                scope,
                answers: completeOpenProcedureAnswers,
            });

            // Assert
            expectSuccessResult(result);
            expect(concurrentReport.answers).toEqual(
                completeOpenProcedureAnswers,
            );
            expect(updateReportMock).toHaveBeenCalledWith(concurrentReport);
            expect(writeLogMock).toHaveBeenCalledTimes(1);
            expect(writeLogMock).toHaveBeenCalledWith({
                batchId: reportBatchId,
                reportId: concurrentReport.id,
            });
        });
    });

    describe("failure", () => {
        it("rethrows a database error other than a lost first-save race", async () => {
            // Arrange
            const databaseError = new Error("connection lost");
            createReportMock.mockRejectedValueOnce(databaseError);

            // Act
            const save = saveProcedureBatchClosingReportUseCase({
                scope,
                answers: completeOpenProcedureAnswers,
            });

            // Assert
            await expect(save).rejects.toBe(databaseError);
            expect(findLockedReportMock).toHaveBeenCalledTimes(1);
        });

        it("refuses a page other than the latest procedure's", async () => {
            // Arrange
            const otherPageScope = { ...scope, isLatestProcedure: false };

            // Act
            const result = await saveProcedureBatchClosingReportUseCase({
                scope: otherPageScope,
                answers: completeOpenProcedureAnswers,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.closingReportNotEditable,
            );
            expect(findLockedReportMock).not.toHaveBeenCalled();
        });

        it("refuses a file whose procedures have not all ended", async () => {
            // Arrange
            const notClosableScope = { ...scope, source: null };

            // Act
            const result = await saveProcedureBatchClosingReportUseCase({
                scope: notClosableScope,
                answers: completeOpenProcedureAnswers,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.batchNotClosable,
            );
        });

        it("refuses a closed file", async () => {
            // Arrange
            const closedScope = {
                ...scope,
                batch: { ...scope.batch, status: ProcedureBatchStatus.Closed },
            };

            // Act
            const result = await saveProcedureBatchClosingReportUseCase({
                scope: closedScope,
                answers: completeOpenProcedureAnswers,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.batchNotOpen,
            );
        });

        it("refuses to change a submitted report", async () => {
            // Arrange
            findLockedReportMock.mockResolvedValue(
                buildReport(
                    completeOpenProcedureAnswers,
                    ProcedureBatchClosingReportStatus.Submitted,
                ),
            );

            // Act
            const result = await saveProcedureBatchClosingReportUseCase({
                scope,
                answers: emptyClosingReportAnswers,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.closingReportSubmitted,
            );
            expect(updateReportMock).not.toHaveBeenCalled();
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
