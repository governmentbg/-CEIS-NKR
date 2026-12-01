import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { QueueClient, QueueJob } from "../../../infrastructure/queues";

const { checkPendingPublicationsMock, getQueueClientMock, loggerMock } =
    vi.hoisted(() => ({
        checkPendingPublicationsMock: vi.fn(),
        getQueueClientMock: vi.fn(),
        loggerMock: {
            info: vi.fn(),
        },
    }));

vi.mock(
    "../../../infrastructure/queues/queue-client",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("../../../infrastructure/queues/queue-client")
        >()),
        getQueueClient: getQueueClientMock,
    }),
);

vi.mock("../../../infrastructure/logging", () => ({
    logger: loggerMock,
}));

vi.mock("../../application/publication-form-service", () => ({
    publicationFormService: {
        checkPendingPublications: checkPendingPublicationsMock,
    },
}));

import { queues } from "../../../infrastructure/queues";
import { startPublicationCheckWorker } from "../../workers/publication-check-worker";

type WorkHandler = (job: QueueJob<object>) => Promise<void>;

type QueueClientMock = QueueClient & {
    readonly schedule: ReturnType<typeof vi.fn>;
    readonly work: ReturnType<typeof vi.fn>;
};

const workerId = "worker-1";
const defaultCronExpression = "30 15 * * *";

function createQueueClientMock(): QueueClientMock {
    return {
        start: vi.fn().mockResolvedValue(undefined),
        stop: vi.fn(),
        ensureQueues: vi.fn().mockResolvedValue(undefined),
        send: vi.fn(),
        sendMany: vi.fn(),
        schedule: vi.fn().mockResolvedValue(undefined),
        work: vi.fn().mockResolvedValue(workerId),
    } as unknown as QueueClientMock;
}

function readRegisteredHandler(queueClient: QueueClientMock): WorkHandler {
    return queueClient.work.mock.calls[0][2] as WorkHandler;
}

function buildJob(): QueueJob<object> {
    return {
        id: "job-1",
        name: queues.publicationFormPublicationCheck,
        data: {},
        currentUserId: "system-user",
    };
}

beforeEach(() => {
    vi.clearAllMocks();
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("startPublicationCheckWorker", () => {
    describe("success", () => {
        it("schedules the daily publication check and consumes its queue", async () => {
            // Arrange
            const queueClient = createQueueClientMock();

            // Act
            const id = await startPublicationCheckWorker({ queueClient });

            // Assert
            expect(id).toBe(workerId);
            expect(queueClient.schedule).toHaveBeenCalledWith(
                queues.publicationFormPublicationCheck,
                defaultCronExpression,
            );
            expect(queueClient.work).toHaveBeenCalledWith(
                queues.publicationFormPublicationCheck,
                {
                    batchSize: 1,
                    localConcurrency: 1,
                    pollingIntervalSeconds: 30,
                },
                expect.any(Function),
            );
        });

        it("uses the shared queue client when none is supplied", async () => {
            // Arrange
            const queueClient = createQueueClientMock();
            getQueueClientMock.mockReturnValue(queueClient);

            // Act
            const id = await startPublicationCheckWorker();

            // Assert
            expect(getQueueClientMock).toHaveBeenCalledTimes(1);
            expect(queueClient.work).toHaveBeenCalledTimes(1);
            expect(id).toBe(workerId);
        });

        it("sweeps every pending publication on each tick and logs its summary", async () => {
            // Arrange
            const queueClient = createQueueClientMock();
            const summary = {
                checked: 2,
                published: 1,
                notPublished: 0,
                publicationFailed: 0,
                stillPending: 1,
                failed: 0,
            };
            checkPendingPublicationsMock.mockResolvedValue(summary);
            await startPublicationCheckWorker({ queueClient });

            // Act
            await readRegisteredHandler(queueClient)(buildJob());

            // Assert
            expect(checkPendingPublicationsMock).toHaveBeenCalledWith();
            expect(loggerMock.info).toHaveBeenCalledWith(
                "publication-forms.publication-check.completed",
                summary,
            );
        });
    });
});
