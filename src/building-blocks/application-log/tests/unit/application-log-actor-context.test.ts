import { AsyncLocalStorage } from "node:async_hooks";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ApplicationLogActor } from "../../application/application-log-actor-context";

const globalForApplicationLogActor = globalThis as unknown as {
    applicationLogActorStorage?: AsyncLocalStorage<ApplicationLogActor>;
};

const validUserId = "11111111-1111-7111-8111-111111111111";
const actor: ApplicationLogActor = {
    userId: validUserId,
    ipAddress: "203.0.113.7",
};

let previousStorage: AsyncLocalStorage<ApplicationLogActor> | undefined;

beforeEach(() => {
    previousStorage = globalForApplicationLogActor.applicationLogActorStorage;
});

afterEach(() => {
    globalForApplicationLogActor.applicationLogActorStorage = previousStorage;
    vi.resetModules();
});

describe("applicationLogActorContext", () => {
    describe("success", () => {
        it("returns undefined from getCurrentActor outside runWithActor", async () => {
            // Arrange
            const { applicationLogActorContext } = await import(
                "../../application/application-log-actor-context"
            );

            // Act
            const currentActor = applicationLogActorContext.getCurrentActor();

            // Assert
            expect(currentActor).toBeUndefined();
        });

        it("exposes the actor inside runWithActor and reuses an existing storage on globalThis", async () => {
            // Arrange
            const existingStorage =
                new AsyncLocalStorage<ApplicationLogActor>();
            globalForApplicationLogActor.applicationLogActorStorage =
                existingStorage;
            vi.resetModules();
            const { applicationLogActorContext } = await import(
                "../../application/application-log-actor-context"
            );

            // Act
            const observedActor = await applicationLogActorContext.runWithActor(
                actor,
                async () => applicationLogActorContext.getCurrentActor(),
            );

            // Assert
            expect(observedActor).toEqual(actor);
            expect(
                globalForApplicationLogActor.applicationLogActorStorage,
            ).toBe(existingStorage);
        });
    });
});
