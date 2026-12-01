import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as database from "../../../database";
import type { QueueClient } from "../../queue-client";
import { queues } from "../../queues";
import {
    getLatestWorkerHeartbeat,
    startWorkerHeartbeat,
} from "../../worker-heartbeat";

const queryRaw = vi.fn();

beforeEach(() => {
    queryRaw.mockReset();
    vi.spyOn(database, "getDatabaseClient").mockReturnValue({
        $queryRaw: queryRaw,
    } as unknown as database.DatabaseClient);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("startWorkerHeartbeat", () => {
    describe("success", () => {
        it("schedules a tick every minute and consumes it with a no-op handler", async () => {
            // Arrange
            const workerId = "heartbeat-worker";
            const queueClient = {
                start: vi.fn().mockResolvedValue(undefined),
                ensureQueues: vi.fn().mockResolvedValue(undefined),
                schedule: vi.fn().mockResolvedValue(undefined),
                work: vi.fn().mockResolvedValue(workerId),
            } as unknown as QueueClient;

            // Act
            const result = await startWorkerHeartbeat(queueClient);

            // Assert
            expect(result).toBe(workerId);
            expect(queueClient.start).toHaveBeenCalledTimes(1);
            expect(queueClient.ensureQueues).toHaveBeenCalledTimes(1);
            expect(queueClient.schedule).toHaveBeenCalledWith(
                queues.workerHeartbeat,
                "* * * * *",
            );
            const [queueName, , handler] = vi.mocked(queueClient.work).mock
                .calls[0];
            expect(queueName).toBe(queues.workerHeartbeat);
            await expect(handler({} as never)).resolves.toBeUndefined();
        });
    });
});

describe("getLatestWorkerHeartbeat", () => {
    describe("success", () => {
        it("returns the latest completion time of a heartbeat tick", async () => {
            // Arrange
            const completedOn = new Date("2026-11-09T10:00:00.000Z");
            queryRaw.mockResolvedValue([{ completedOn }]);

            // Act
            const result = await getLatestWorkerHeartbeat();

            // Assert
            expect(result).toBe(completedOn);
            expect(queryRaw).toHaveBeenCalledWith(
                expect.objectContaining({ values: [queues.workerHeartbeat] }),
            );
        });

        it("returns null when no heartbeat tick has completed", async () => {
            // Arrange
            queryRaw.mockResolvedValue([{ completedOn: null }]);

            // Act
            const result = await getLatestWorkerHeartbeat();

            // Assert
            expect(result).toBeNull();
        });
    });
});
