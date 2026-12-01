import type { DomainEventHandler } from "./domain-event-handler";

export type DomainEventHandlerRegistry = {
    getHandlers(eventType: string): readonly DomainEventHandler[];
};

export function createDomainEventHandlerRegistry(
    handlers: readonly DomainEventHandler[],
): DomainEventHandlerRegistry {
    const handlersByType = new Map<string, DomainEventHandler[]>();

    for (const handler of handlers) {
        const eventHandlers = handlersByType.get(handler.eventType) ?? [];
        eventHandlers.push(handler);
        handlersByType.set(handler.eventType, eventHandlers);
    }

    return {
        getHandlers(eventType: string): readonly DomainEventHandler[] {
            return handlersByType.get(eventType) ?? [];
        },
    };
}
