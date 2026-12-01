import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../queues", () => ({
    getQueueClient: vi.fn(),
    queues: { domainEvents: "domain-events" },
}));

import type { DomainEvent } from "../../../../domain/events";
import { getQueueClient, queues } from "../../../queues";
import { queuedDomainEventDispatcher } from "../../queued-domain-event-dispatcher";

const getQueueClientMock = vi.mocked(getQueueClient);
const sendMock = vi.fn();

beforeEach(() => {
    vi.clearAllMocks();
    sendMock.mockResolvedValue("job-id");
    getQueueClientMock.mockReturnValue({
        send: sendMock,
    } as unknown as ReturnType<typeof getQueueClient>);
});

describe("queuedDomainEventDispatcher.dispatch", () => {
    describe("success", () => {
        it("enqueues the event on the domain-events queue", async () => {
            // Arrange
            const event: DomainEvent = {
                type: "procedure.published",
                payload: { procedureId: "procedure-1" },
            };

            // Act
            await queuedDomainEventDispatcher.dispatch(event);

            // Assert
            expect(sendMock).toHaveBeenCalledTimes(1);
            expect(sendMock).toHaveBeenCalledWith(queues.domainEvents, event);
        });
    });
});

describe("queuedDomainEventDispatcher.dispatchMany", () => {
    describe("success", () => {
        it("enqueues every event in order", async () => {
            // Arrange
            const firstEvent: DomainEvent = {
                type: "procedure.published",
                payload: { procedureId: "procedure-1" },
            };
            const secondEvent: DomainEvent = {
                type: "concession.updated",
                payload: { concessionId: "concession-1" },
            };

            // Act
            await queuedDomainEventDispatcher.dispatchMany([
                firstEvent,
                secondEvent,
            ]);

            // Assert
            expect(sendMock.mock.calls).toEqual([
                [queues.domainEvents, firstEvent],
                [queues.domainEvents, secondEvent],
            ]);
        });

        it("enqueues nothing when dispatching an empty list", async () => {
            // Arrange
            const events: readonly DomainEvent[] = [];

            // Act
            await queuedDomainEventDispatcher.dispatchMany(events);

            // Assert
            expect(sendMock).not.toHaveBeenCalled();
        });
    });
});
