import { describe, expect, it } from "vitest";

import type { DomainEventHandler } from "../../domain-event-handler";
import { createDomainEventHandlerRegistry } from "../../domain-event-handler-registry";

function createHandler(eventType: string, name: string): DomainEventHandler {
    return {
        eventType,
        name,
        handle: async () => {},
    };
}

describe("createDomainEventHandlerRegistry", () => {
    describe("success", () => {
        it("groups handlers by event type in registration order", () => {
            // Arrange
            const eventType = "procedure.published";
            const firstHandler = createHandler(eventType, "first");
            const otherHandler = createHandler("concession.created", "other");
            const secondHandler = createHandler(eventType, "second");

            // Act
            const registry = createDomainEventHandlerRegistry([
                firstHandler,
                otherHandler,
                secondHandler,
            ]);

            // Assert
            expect(registry.getHandlers(eventType)).toEqual([
                firstHandler,
                secondHandler,
            ]);
            expect(registry.getHandlers(otherHandler.eventType)).toEqual([
                otherHandler,
            ]);
        });

        it("returns no handlers for an event type nobody handles", () => {
            // Arrange
            const registry = createDomainEventHandlerRegistry([
                createHandler("procedure.published", "handler"),
            ]);

            // Act
            const handlers = registry.getHandlers("unhandled.event");

            // Assert
            expect(handlers).toEqual([]);
        });
    });
});
