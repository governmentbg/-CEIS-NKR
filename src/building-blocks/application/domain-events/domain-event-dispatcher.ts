import type { DomainEvent } from "../../domain/events";

export interface DomainEventDispatcher {
    dispatch(event: DomainEvent): Promise<void>;
    dispatchMany(events: readonly DomainEvent[]): Promise<void>;
}
