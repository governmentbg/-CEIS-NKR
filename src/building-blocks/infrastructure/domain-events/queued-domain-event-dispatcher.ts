import "server-only";

import type { DomainEventDispatcher } from "../../application/domain-events";
import type { DomainEvent } from "../../domain/events";

import { getQueueClient, queues } from "../queues";

export const queuedDomainEventDispatcher = {
    async dispatch(event: DomainEvent): Promise<void> {
        await dispatchEvent(event);
    },

    async dispatchMany(events: readonly DomainEvent[]): Promise<void> {
        for (const event of events) {
            await dispatchEvent(event);
        }
    },
} satisfies DomainEventDispatcher;

async function dispatchEvent(event: DomainEvent): Promise<void> {
    await getQueueClient().send(queues.domainEvents, event);
}
