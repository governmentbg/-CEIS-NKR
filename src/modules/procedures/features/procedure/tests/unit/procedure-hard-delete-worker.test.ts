import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { environmentVariableNames } from "@/building-blocks/infrastructure/environment";
import { logger } from "@/building-blocks/infrastructure/logging";
import * as queueModule from "@/building-blocks/infrastructure/queues";
import { queues } from "@/building-blocks/infrastructure/queues";
import { applicationSpanNames } from "@/building-blocks/infrastructure/telemetry";
import * as sweepDeletedProceduresModule from "../../application/sweep-deleted-procedures/sweep-deleted-procedures";
import { startProcedureHardDeleteWorker } from "../../workers/procedure-hard-delete-worker";

const workerId = "procedure-hard-delete-worker";

type ScheduledWorkerInput = {
    readonly handleTick: () => Promise<void>;
};

let startScheduledQueueWorkerMock: MockInstance<
    typeof queueModule.startScheduledQueueWorker
>;
let loggerInfoMock: MockInstance<typeof logger.info>;
let sweepDeletedProceduresMock: MockInstance<
    typeof sweepDeletedProceduresModule.sweepDeletedProcedures
>;

function capturedWorkerInput(): ScheduledWorkerInput {
    return startScheduledQueueWorkerMock.mock
        .calls[0]?.[0] as ScheduledWorkerInput;
}

beforeEach(() => {
    startScheduledQueueWorkerMock = vi
        .spyOn(queueModule, "startScheduledQueueWorker")
        .mockResolvedValue(workerId);
    loggerInfoMock = vi.spyOn(logger, "info").mockReturnValue(undefined);
    sweepDeletedProceduresMock = vi.spyOn(
        sweepDeletedProceduresModule,
        "sweepDeletedProcedures",
    );
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("startProcedureHardDeleteWorker", () => {
    describe("success", () => {
        it("starts the scheduled hard-delete queue worker with its queue, cron setting and default cadence", async () => {
            // Arrange
            const expectedCron = "0 3 * * *";

            // Act
            const result = await startProcedureHardDeleteWorker();

            // Assert
            expect(result).toBe(workerId);
            expect(startScheduledQueueWorkerMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    queueName: queues.procedureHardDelete,
                    cronEnvironmentVariableName:
                        environmentVariableNames.procedureHardDeleteCron,
                    defaultCronExpression: expectedCron,
                    spanName:
                        applicationSpanNames.procedureHardDeleteWorkerJobExecute,
                    queueClient: undefined,
                    pollingIntervalSeconds: undefined,
                }),
            );
        });

        it("sweeps the deleted procedures on each tick and logs the summary", async () => {
            // Arrange
            sweepDeletedProceduresMock.mockResolvedValue({
                hardDeletedCount: 2,
            });
            await startProcedureHardDeleteWorker();

            // Act
            await capturedWorkerInput().handleTick();

            // Assert
            expect(sweepDeletedProceduresMock).toHaveBeenCalledTimes(1);
            expect(loggerInfoMock).toHaveBeenCalledWith(
                "procedures.hard-delete.completed",
                { hardDeletedCount: 2 },
            );
        });
    });
});
