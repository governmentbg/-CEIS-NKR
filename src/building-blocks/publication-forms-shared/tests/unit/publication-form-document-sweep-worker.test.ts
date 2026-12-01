import { beforeEach, describe, expect, it, vi } from "vitest";

const { loggerErrorMock, loggerInfoMock, startScheduledQueueWorkerMock } =
    vi.hoisted(() => ({
        loggerErrorMock: vi.fn(),
        loggerInfoMock: vi.fn(),
        startScheduledQueueWorkerMock: vi.fn(),
    }));

vi.mock("../../../infrastructure/queues", () => ({
    queues: { publicationFormDocumentSweep: "publication-form-document-sweep" },
    startScheduledQueueWorker: startScheduledQueueWorkerMock,
}));

vi.mock("../../../infrastructure/logging", () => ({
    logger: { error: loggerErrorMock, info: loggerInfoMock },
}));

import { startPublicationFormDocumentSweepWorker } from "../../workers/publication-form-document-sweep-worker";

const workerId = "publication-form-document-sweep-worker-1";

const concessionsSummary = { examinedCandidates: 4, scheduled: 2 };
const procedureSummary = { examinedCandidates: 1, scheduled: 0 };

type TickHandler = () => Promise<void>;

function startedTickHandler(): TickHandler {
    const [options] = startScheduledQueueWorkerMock.mock.calls[0];

    return options.handleTick;
}

beforeEach(() => {
    vi.clearAllMocks();
    startScheduledQueueWorkerMock.mockResolvedValue(workerId);
});

describe("startPublicationFormDocumentSweepWorker", () => {
    describe("success", () => {
        it("starts the scheduled queue worker and returns its id", async () => {
            // Arrange
            const schedulers = [
                {
                    name: "concessions",
                    schedule: vi.fn().mockResolvedValue(concessionsSummary),
                },
            ];

            // Act
            const id = await startPublicationFormDocumentSweepWorker({
                schedulers,
                pollingIntervalSeconds: 30,
            });

            // Assert
            expect(id).toBe(workerId);
            expect(startScheduledQueueWorkerMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    queueName: "publication-form-document-sweep",
                    pollingIntervalSeconds: 30,
                    handleTick: expect.any(Function),
                }),
            );
        });

        it("runs each scheduler in turn and logs the summary of every completed sweep", async () => {
            // Arrange
            const concessions = {
                name: "concessions",
                schedule: vi.fn().mockResolvedValue(concessionsSummary),
            };
            const procedures = {
                name: "procedures",
                schedule: vi.fn().mockResolvedValue(procedureSummary),
            };
            await startPublicationFormDocumentSweepWorker({
                schedulers: [concessions, procedures],
            });

            // Act
            await startedTickHandler()();

            // Assert
            expect(concessions.schedule).toHaveBeenCalledTimes(1);
            expect(procedures.schedule).toHaveBeenCalledTimes(1);
            expect(loggerInfoMock).toHaveBeenNthCalledWith(
                1,
                "concessions.notice-document-sweep.completed",
                concessionsSummary,
            );
            expect(loggerInfoMock).toHaveBeenNthCalledWith(
                2,
                "procedures.notice-document-sweep.completed",
                procedureSummary,
            );
            expect(loggerErrorMock).not.toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("keeps sweeping the remaining schedulers and rethrows the failures together", async () => {
            // Arrange
            const scheduleError = new Error("render queue unavailable");
            const failing = {
                name: "concessions",
                schedule: vi.fn().mockRejectedValue(scheduleError),
            };
            const healthy = {
                name: "procedures",
                schedule: vi.fn().mockResolvedValue(procedureSummary),
            };
            await startPublicationFormDocumentSweepWorker({
                schedulers: [failing, healthy],
            });

            // Act
            const tickPromise = startedTickHandler()();

            // Assert
            await expect(tickPromise).rejects.toThrow(
                "1 of 2 notice document sweeps failed.",
            );
            const aggregate = await tickPromise.catch(
                (error: unknown) => error,
            );
            expect(aggregate).toBeInstanceOf(AggregateError);
            expect((aggregate as AggregateError).errors).toEqual([
                scheduleError,
            ]);
            expect(healthy.schedule).toHaveBeenCalledTimes(1);
            expect(loggerErrorMock).toHaveBeenCalledWith(
                scheduleError,
                "publication-forms.document-sweep.failed",
                { schedulerName: "concessions" },
            );
            expect(loggerInfoMock).toHaveBeenCalledWith(
                "procedures.notice-document-sweep.completed",
                procedureSummary,
            );
        });
    });
});
