import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { failure, failureKind, success } from "@/building-blocks/domain/result";
import * as database from "@/building-blocks/infrastructure/database";
import { logger } from "@/building-blocks/infrastructure/logging";
import { recordProcedureBatchClosingRemindersSent } from "../../application/record-procedure-batch-closing-reminders-sent/record-procedure-batch-closing-reminders-sent";
import { procedureBatchReadOnlyRepository } from "../../infrastructure/procedure-batch-read-only-repository";
import { procedureBatchRepository } from "../../infrastructure/procedure-batch-repository";

let loggerWarnMock: MockInstance<typeof logger.warn>;
let findBatchMock: MockInstance<
    typeof procedureBatchRepository.findByIdForUpdate
>;
let updateBatchMock: MockInstance<typeof procedureBatchRepository.update>;

const recordedBatchId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const skippedBatchId = "019ee082-2000-7000-a92b-02af505a2bb6";
const missingBatchId = "019ee082-3000-7000-a92b-03af505a2bb6";
const sentAt = new Date("2026-06-15T08:00:00.000Z");
const procedureStatuses = ["OPEN"];

const recordReminderMock = vi.fn();

function buildBatch(id: string) {
    return { id, recordClosingReminderSent: recordReminderMock } as never;
}

beforeEach(() => {
    vi.spyOn(database, "executeInTransaction").mockImplementation(
        async (operation) => operation(),
    );
    loggerWarnMock = vi.spyOn(logger, "warn").mockReturnValue(undefined);
    findBatchMock = vi
        .spyOn(procedureBatchRepository, "findByIdForUpdate")
        .mockResolvedValue(undefined as never);
    updateBatchMock = vi
        .spyOn(procedureBatchRepository, "update")
        .mockResolvedValue(undefined as never);
    vi.spyOn(
        procedureBatchReadOnlyRepository,
        "findProcedureStatuses",
    ).mockResolvedValue(procedureStatuses as never);
    recordReminderMock.mockReturnValue(success());
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("recordProcedureBatchClosingRemindersSent", () => {
    describe("success", () => {
        it("records the reminder on each batch found and returns the recorded ids", async () => {
            // Arrange
            findBatchMock.mockResolvedValueOnce(buildBatch(recordedBatchId));

            // Act
            const result = await recordProcedureBatchClosingRemindersSent(
                [recordedBatchId],
                sentAt,
            );

            // Assert
            expect(result).toEqual([recordedBatchId]);
            expect(recordReminderMock).toHaveBeenCalledWith({
                sentAt,
                procedureStatuses,
            });
            expect(updateBatchMock).toHaveBeenCalledTimes(1);
        });

        it("skips a batch that cannot record the reminder and keeps going with the rest", async () => {
            // Arrange
            const notRecordable = failure({
                kind: failureKind.state,
                messageKeyword: "batchNotOpen",
            });
            recordReminderMock
                .mockReturnValueOnce(notRecordable)
                .mockReturnValueOnce(success());
            findBatchMock
                .mockResolvedValueOnce(buildBatch(skippedBatchId))
                .mockResolvedValueOnce(buildBatch(recordedBatchId));

            // Act
            const result = await recordProcedureBatchClosingRemindersSent(
                [skippedBatchId, recordedBatchId],
                sentAt,
            );

            // Assert
            expect(result).toEqual([recordedBatchId]);
            expect(updateBatchMock).toHaveBeenCalledTimes(1);
            expect(loggerWarnMock).toHaveBeenCalledWith(
                "procedures.batch-closing-reminder.batch-skipped",
                { batchId: skippedBatchId, messageKeyword: "batchNotOpen" },
            );
        });

        it("skips a batch that no longer exists and records nothing for it", async () => {
            // Arrange
            findBatchMock.mockResolvedValueOnce(null);

            // Act
            const result = await recordProcedureBatchClosingRemindersSent(
                [missingBatchId],
                sentAt,
            );

            // Assert
            expect(result).toEqual([]);
            expect(recordReminderMock).not.toHaveBeenCalled();
            expect(updateBatchMock).not.toHaveBeenCalled();
            expect(loggerWarnMock).toHaveBeenCalledWith(
                "procedures.batch-closing-reminder.batch-skipped",
                { batchId: missingBatchId },
            );
        });
    });
});
