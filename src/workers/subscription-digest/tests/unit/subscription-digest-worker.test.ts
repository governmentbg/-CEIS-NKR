import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { QueueClient } from "@/building-blocks/infrastructure/queues";

const { startScheduledQueueWorkerMock, runSubscriptionDigestMock, loggerMock } =
    vi.hoisted(() => ({
        startScheduledQueueWorkerMock: vi.fn(),
        runSubscriptionDigestMock: vi.fn(),
        loggerMock: {
            info: vi.fn(),
        },
    }));

vi.mock("@/building-blocks/infrastructure/queues", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("@/building-blocks/infrastructure/queues")
    >()),
    startScheduledQueueWorker: startScheduledQueueWorkerMock,
}));

vi.mock("@/building-blocks/infrastructure/logging", () => ({
    logger: loggerMock,
}));

vi.mock("../../run-subscription-digest", () => ({
    runSubscriptionDigest: runSubscriptionDigestMock,
}));

import { environmentVariableNames } from "@/building-blocks/infrastructure/environment";
import { queues } from "@/building-blocks/infrastructure/queues";
import { applicationSpanNames } from "@/building-blocks/infrastructure/telemetry";
import { startSubscriptionDigestWorker } from "../../subscription-digest-worker";

const defaultCronExpression = "0 4 * * *";

type ScheduledWorkerInput = {
    readonly handleTick: () => Promise<void>;
    readonly queueClient?: QueueClient;
    readonly pollingIntervalSeconds?: number;
};

function readScheduledWorkerInput(): ScheduledWorkerInput {
    return startScheduledQueueWorkerMock.mock
        .calls[0][0] as ScheduledWorkerInput;
}

beforeEach(() => {
    vi.resetAllMocks();
    startScheduledQueueWorkerMock.mockResolvedValue("worker-1");
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("startSubscriptionDigestWorker", () => {
    describe("success", () => {
        it("schedules the digest queue with the default cron and the digest span", async () => {
            // Arrange
            const queueClient = {} as QueueClient;

            // Act
            const id = await startSubscriptionDigestWorker({
                queueClient,
                pollingIntervalSeconds: 60,
            });

            // Assert
            expect(id).toBe("worker-1");
            expect(startScheduledQueueWorkerMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    queueName: queues.subscriptionDigest,
                    cronEnvironmentVariableName:
                        environmentVariableNames.subscriptionDigestCron,
                    defaultCronExpression,
                    spanName:
                        applicationSpanNames.subscriptionDigestWorkerJobExecute,
                    queueClient,
                    pollingIntervalSeconds: 60,
                }),
            );
        });

        it("schedules the worker without explicit options when none are given", async () => {
            // Arrange
            const noOptions = undefined;

            // Act
            await startSubscriptionDigestWorker(noOptions);

            // Assert
            const input = readScheduledWorkerInput();
            expect(input.queueClient).toBeUndefined();
            expect(input.pollingIntervalSeconds).toBeUndefined();
        });

        it("runs the digest on each tick and logs the completed summary", async () => {
            // Arrange
            const summary = { matchedEmails: 3 };
            runSubscriptionDigestMock.mockResolvedValue(summary);
            await startSubscriptionDigestWorker({
                queueClient: {} as QueueClient,
            });

            // Act
            await readScheduledWorkerInput().handleTick();

            // Assert
            expect(runSubscriptionDigestMock).toHaveBeenCalledTimes(1);
            expect(loggerMock.info).toHaveBeenCalledWith(
                "subscriptions.digest.completed",
                { matchedEmails: summary.matchedEmails },
            );
        });
    });
});
