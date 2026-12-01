import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../database", () => ({
    getDatabaseClient: vi.fn(),
}));

import { startHandlerExecutionResult } from "../../../../application/domain-events";
import { getDatabaseClient } from "../../../database";
import { domainEventHandlerExecutionRepository } from "../../domain-event-handler-execution-repository";

const getDatabaseClientMock = vi.mocked(getDatabaseClient);
const findUniqueMock = vi.fn();
const createMock = vi.fn();

const queueJobId = "job-1";
const handlerName = "notify-concedent";
const eventType = "procedure.published";
const completedAt = new Date("2026-05-12T10:30:00.000Z");

beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(completedAt);
    getDatabaseClientMock.mockReturnValue({
        domainEventHandlerExecution: {
            findUnique: findUniqueMock,
            create: createMock,
        },
    } as unknown as ReturnType<typeof getDatabaseClient>);
});

afterEach(() => {
    vi.useRealTimers();
});

describe("domainEventHandlerExecutionRepository.start", () => {
    describe("success", () => {
        it("returns alreadyCompleted when the handler already has an execution for the job", async () => {
            // Arrange
            findUniqueMock.mockResolvedValue({ queueJobId, handlerName });

            // Act
            const result = await domainEventHandlerExecutionRepository.start({
                queueJobId,
                handlerName,
            });

            // Assert
            expect(result).toBe(startHandlerExecutionResult.alreadyCompleted);
            expect(findUniqueMock).toHaveBeenCalledWith({
                where: {
                    queueJobId_handlerName: { queueJobId, handlerName },
                },
            });
        });

        it("returns started when the handler has no execution for the job yet", async () => {
            // Arrange
            findUniqueMock.mockResolvedValue(null);

            // Act
            const result = await domainEventHandlerExecutionRepository.start({
                queueJobId,
                handlerName,
            });

            // Assert
            expect(result).toBe(startHandlerExecutionResult.started);
        });
    });
});

describe("domainEventHandlerExecutionRepository.markCompleted", () => {
    describe("success", () => {
        it("records the completed execution with the job, event type and handler", async () => {
            // Arrange
            const input = { queueJobId, handlerName, eventType };

            // Act
            await domainEventHandlerExecutionRepository.markCompleted(input);

            // Assert
            expect(createMock).toHaveBeenCalledTimes(1);
            expect(createMock).toHaveBeenCalledWith({
                data: {
                    id: expect.any(String),
                    queueJobId,
                    eventType,
                    handlerName,
                    completedAt,
                },
            });
        });
    });
});
