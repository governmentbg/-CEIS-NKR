import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.setConfig({ testTimeout: 30_000 });

const mocks = vi.hoisted(() => ({
    registerProcessErrorHandlers: vi.fn(),
    initializeTelemetry: vi.fn(),
    createDomainEventHandlerRegistry: vi.fn(),
    startDomainEventWorker: vi.fn(),
    loggerInfo: vi.fn(),
    loggerWarn: vi.fn(),
    startPublicationCheckWorker: vi.fn(),
    startPublicationFormDocumentWorker: vi.fn(),
    startPublicationFormDocumentSweepWorker: vi.fn(),
    startPageDocumentCleanupWorker: vi.fn(),
    startConcessionHardDeleteWorker: vi.fn(),
    startProcedureHardDeleteWorker: vi.fn(),
    startProcedureCorrigendumNoticeDocumentWorker: vi.fn(),
    startNewsArticleDocumentCleanupWorker: vi.fn(),
    startSubscriptionDigestWorker: vi.fn(),
    startSubscriptionDigestEmailWorker: vi.fn(),
    startProcedureBatchClosingReminderWorker: vi.fn(),
    startProcedureBatchClosingReminderEmailWorker: vi.fn(),
    startWorkerHeartbeat: vi.fn(),
    scheduleMissingNoticeDocuments: vi.fn(),
    scheduleMissingConcessionNoticeDocuments: vi.fn(),
    scheduleMissingConcessionExecutionInfoDocuments: vi.fn(),
    registry: { getHandlers: vi.fn() },
}));

vi.mock("@/building-blocks/application/domain-events", () => ({
    createDomainEventHandlerRegistry: mocks.createDomainEventHandlerRegistry,
}));
vi.mock("@/building-blocks/document", () => ({
    documentDomainEventHandlers: ["document-handler"],
}));
vi.mock("@/building-blocks/infrastructure/domain-events", () => ({
    startDomainEventWorker: mocks.startDomainEventWorker,
}));
vi.mock("@/building-blocks/infrastructure/logging", () => ({
    logger: { info: mocks.loggerInfo, warn: mocks.loggerWarn },
}));
vi.mock("@/building-blocks/infrastructure/process-error-handlers", () => ({
    registerProcessErrorHandlers: mocks.registerProcessErrorHandlers,
}));
vi.mock("@/building-blocks/infrastructure/queues", () => ({
    startWorkerHeartbeat: mocks.startWorkerHeartbeat,
}));
vi.mock("@/building-blocks/infrastructure/telemetry", () => ({
    initializeTelemetry: mocks.initializeTelemetry,
}));
vi.mock("@/building-blocks/publication-forms-shared", () => ({
    startPublicationCheckWorker: mocks.startPublicationCheckWorker,
    startPublicationFormDocumentWorker:
        mocks.startPublicationFormDocumentWorker,
    startPublicationFormDocumentSweepWorker:
        mocks.startPublicationFormDocumentSweepWorker,
}));
vi.mock("@/modules/concessions", () => ({
    concessionsDomainEventHandlers: ["concessions-handler"],
    scheduleMissingConcessionExecutionInfoDocuments:
        mocks.scheduleMissingConcessionExecutionInfoDocuments,
    scheduleMissingConcessionNoticeDocuments:
        mocks.scheduleMissingConcessionNoticeDocuments,
    startConcessionHardDeleteWorker: mocks.startConcessionHardDeleteWorker,
}));
vi.mock("@/modules/content-library", () => ({
    contentLibraryDomainEventHandlers: ["content-library-handler"],
    startPageDocumentCleanupWorker: mocks.startPageDocumentCleanupWorker,
}));
vi.mock("@/modules/core", () => ({
    coreDomainEventHandlers: ["core-handler"],
}));
vi.mock("@/modules/news", () => ({
    newsDomainEventHandlers: ["news-handler"],
    startNewsArticleDocumentCleanupWorker:
        mocks.startNewsArticleDocumentCleanupWorker,
}));
vi.mock("@/modules/procedures", () => ({
    proceduresDomainEventHandlers: ["procedures-handler"],
    scheduleMissingNoticeDocuments: mocks.scheduleMissingNoticeDocuments,
    startProcedureCorrigendumNoticeDocumentWorker:
        mocks.startProcedureCorrigendumNoticeDocumentWorker,
    startProcedureHardDeleteWorker: mocks.startProcedureHardDeleteWorker,
}));
vi.mock(
    "../../procedure-batch-closing-reminder/procedure-batch-closing-reminder-email-worker",
    () => ({
        startProcedureBatchClosingReminderEmailWorker:
            mocks.startProcedureBatchClosingReminderEmailWorker,
    }),
);
vi.mock(
    "../../procedure-batch-closing-reminder/procedure-batch-closing-reminder-worker",
    () => ({
        startProcedureBatchClosingReminderWorker:
            mocks.startProcedureBatchClosingReminderWorker,
    }),
);
vi.mock("../../subscription-digest/subscription-digest-email-worker", () => ({
    startSubscriptionDigestEmailWorker:
        mocks.startSubscriptionDigestEmailWorker,
}));
vi.mock("../../subscription-digest/subscription-digest-worker", () => ({
    startSubscriptionDigestWorker: mocks.startSubscriptionDigestWorker,
}));

const workerStartFunctions = [
    "startPublicationCheckWorker",
    "startPublicationFormDocumentWorker",
    "startPageDocumentCleanupWorker",
    "startConcessionHardDeleteWorker",
    "startProcedureHardDeleteWorker",
    "startProcedureCorrigendumNoticeDocumentWorker",
    "startNewsArticleDocumentCleanupWorker",
    "startSubscriptionDigestWorker",
    "startSubscriptionDigestEmailWorker",
    "startProcedureBatchClosingReminderWorker",
    "startProcedureBatchClosingReminderEmailWorker",
    "startWorkerHeartbeat",
] as const;

beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    vi.stubEnv("BACKGROUND_JOBS_ENABLED", "true");
    mocks.createDomainEventHandlerRegistry.mockReturnValue(mocks.registry);
    mocks.startDomainEventWorker.mockResolvedValue("domain-events-worker");
    for (const name of workerStartFunctions) {
        mocks[name].mockResolvedValue(undefined);
    }
    mocks.startPublicationFormDocumentSweepWorker.mockResolvedValue(undefined);
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
});

describe("background-jobs worker", () => {
    describe("success", () => {
        it("registers process error handlers and telemetry, then logs the start before running the consumers", async () => {
            // Arrange
            const workerName = "background-jobs";

            // Act
            await import("../../background-jobs.worker");

            // Assert
            expect(mocks.registerProcessErrorHandlers).toHaveBeenCalledTimes(1);
            expect(mocks.initializeTelemetry).toHaveBeenCalledTimes(1);
            expect(mocks.loggerInfo).toHaveBeenCalledWith("worker.started", {
                workerName,
            });
        });

        it("builds the domain-event registry from every module's handlers and starts the pipeline with it", async () => {
            // Arrange
            const expectedHandlers = [
                "document-handler",
                "core-handler",
                "content-library-handler",
                "news-handler",
                "procedures-handler",
                "concessions-handler",
            ];

            // Act
            await import("../../background-jobs.worker");

            // Assert
            expect(mocks.createDomainEventHandlerRegistry).toHaveBeenCalledWith(
                expectedHandlers,
            );
            expect(mocks.startDomainEventWorker).toHaveBeenCalledWith({
                registry: mocks.registry,
            });
        });

        it("starts every cron-scheduled sweep with the notice document schedulers of each module", async () => {
            // Arrange
            const expectedSchedulers = [
                {
                    name: "procedures",
                    schedule: mocks.scheduleMissingNoticeDocuments,
                },
                {
                    name: "concessions",
                    schedule: mocks.scheduleMissingConcessionNoticeDocuments,
                },
                {
                    name: "concession-execution-info",
                    schedule:
                        mocks.scheduleMissingConcessionExecutionInfoDocuments,
                },
            ];

            // Act
            await import("../../background-jobs.worker");

            // Assert
            expect(
                mocks.startPublicationFormDocumentSweepWorker,
            ).toHaveBeenCalledWith({ schedulers: expectedSchedulers });
        });

        it("starts every remaining background consumer exactly once", async () => {
            // Arrange
            const consumers = workerStartFunctions;

            // Act
            await import("../../background-jobs.worker");

            // Assert
            for (const name of consumers) {
                expect(mocks[name]).toHaveBeenCalledTimes(1);
            }
            expect(mocks.startDomainEventWorker).toHaveBeenCalledTimes(1);
            expect(
                mocks.startPublicationFormDocumentSweepWorker,
            ).toHaveBeenCalledTimes(1);
        });

        it.each([
            ["unset", undefined],
            ["false", "false"],
            ["TRUE", "TRUE"],
        ])(
            "stays alive without starting any consumer when BACKGROUND_JOBS_ENABLED is %s",
            async (_, value) => {
                // Arrange
                const variableName = "BACKGROUND_JOBS_ENABLED";
                vi.useFakeTimers();
                vi.stubEnv(variableName, value);

                // Act
                await import("../../background-jobs.worker");

                // Assert
                expect(mocks.loggerWarn).toHaveBeenCalledWith(
                    "worker.disabled",
                    {
                        workerName: "background-jobs",
                        variableName,
                    },
                );
                expect(mocks.loggerInfo).not.toHaveBeenCalled();
                expect(mocks.startDomainEventWorker).not.toHaveBeenCalled();
                expect(
                    mocks.startPublicationFormDocumentSweepWorker,
                ).not.toHaveBeenCalled();
                for (const name of workerStartFunctions) {
                    expect(mocks[name]).not.toHaveBeenCalled();
                }
                expect(vi.getTimerCount()).toBe(1);
            },
        );
    });
});
