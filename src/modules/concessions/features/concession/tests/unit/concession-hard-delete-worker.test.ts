import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
    QueueClient,
    QueueJob,
} from "@/building-blocks/infrastructure/queues";

const { loggerMock, sweepDeletedConcessionsMock } = vi.hoisted(() => ({
    loggerMock: {
        info: vi.fn(),
    },
    sweepDeletedConcessionsMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/logging", () => ({
    logger: loggerMock,
}));

vi.mock(
    "../../application/sweep-deleted-concessions/sweep-deleted-concessions",
    () => ({
        sweepDeletedConcessions: sweepDeletedConcessionsMock,
    }),
);

import { queues } from "@/building-blocks/infrastructure/queues";
import { startConcessionHardDeleteWorker } from "../../workers/concession-hard-delete-worker";

type WorkHandler = (job: QueueJob<object>) => Promise<void>;

type QueueClientMock = QueueClient & {
    readonly schedule: ReturnType<typeof vi.fn>;
    readonly work: ReturnType<typeof vi.fn>;
};

const workerId = "worker-1";
const defaultCronExpression = "0 3 * * *";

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
        name: queues.concessionHardDelete,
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

describe("startConcessionHardDeleteWorker", () => {
    describe("success", () => {
        it("schedules the nightly purge and consumes the hard-delete queue", async () => {
            // Arrange
            const queueClient = createQueueClientMock();

            // Act
            const id = await startConcessionHardDeleteWorker({ queueClient });

            // Assert
            expect(id).toBe(workerId);
            expect(queueClient.schedule).toHaveBeenCalledWith(
                queues.concessionHardDelete,
                defaultCronExpression,
            );
            expect(queueClient.work).toHaveBeenCalledWith(
                queues.concessionHardDelete,
                {
                    batchSize: 1,
                    localConcurrency: 1,
                    pollingIntervalSeconds: 30,
                },
                expect.any(Function),
            );
        });

        it("runs the deleted-concession sweep on each tick and logs its summary", async () => {
            // Arrange
            const queueClient = createQueueClientMock();
            const summary = { hardDeletedCount: 3 };
            sweepDeletedConcessionsMock.mockResolvedValue(summary);
            await startConcessionHardDeleteWorker({ queueClient });

            // Act
            await readRegisteredHandler(queueClient)(buildJob());

            // Assert
            expect(sweepDeletedConcessionsMock).toHaveBeenCalledTimes(1);
            expect(loggerMock.info).toHaveBeenCalledWith(
                "concessions.hard-delete.completed",
                summary,
            );
        });
    });
});
