import { AsyncLocalStorage } from "node:async_hooks";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EnvironmentConfigurationError } from "../../../environment/environment-configuration-error";
import {
    auditActorContext,
    registerAuditActorSessionResolver,
} from "../../audit-actor-context";

const globalForAuditActor = globalThis as unknown as {
    auditActorStorage?: AsyncLocalStorage<string>;
    auditActorSessionResolver?: () => Promise<string | null>;
};

const ambientUserId = "11111111-1111-7111-8111-111111111111";
const sessionUserId = "22222222-2222-7222-8222-222222222222";
const defaultUserId = "33333333-3333-7333-8333-333333333333";

let previousStorage: AsyncLocalStorage<string> | undefined;
let previousResolver: (() => Promise<string | null>) | undefined;

beforeEach(() => {
    previousStorage = globalForAuditActor.auditActorStorage;
    previousResolver = globalForAuditActor.auditActorSessionResolver;
    vi.stubEnv("DEFAULT_USER_ID", defaultUserId);
});

afterEach(() => {
    globalForAuditActor.auditActorSessionResolver = previousResolver;
    globalForAuditActor.auditActorStorage = previousStorage;
    vi.unstubAllEnvs();
    vi.resetModules();
});

describe("auditActorContext", () => {
    describe("getCurrentAuditActorUserIdOrDefault", () => {
        describe("success", () => {
            it("returns the ambient user id inside runWithUserId", async () => {
                // Arrange
                registerAuditActorSessionResolver(async () => sessionUserId);

                // Act
                const userId = await auditActorContext.runWithUserId(
                    ambientUserId,
                    () =>
                        auditActorContext.getCurrentAuditActorUserIdOrDefault(),
                );

                // Assert
                expect(userId).toBe(ambientUserId);
            });

            it("returns the session user id when no ambient actor is set", async () => {
                // Arrange
                registerAuditActorSessionResolver(async () => sessionUserId);

                // Act
                const userId =
                    await auditActorContext.getCurrentAuditActorUserIdOrDefault();

                // Assert
                expect(userId).toBe(sessionUserId);
            });

            it("falls back to DEFAULT_USER_ID when the session resolver returns null", async () => {
                // Arrange
                registerAuditActorSessionResolver(async () => null);

                // Act
                const userId =
                    await auditActorContext.getCurrentAuditActorUserIdOrDefault();

                // Assert
                expect(userId).toBe(defaultUserId);
            });

            it("falls back to DEFAULT_USER_ID when the session is outside a request scope", async () => {
                // Arrange
                registerAuditActorSessionResolver(async () => {
                    throw new Error(
                        "headers was called outside a request scope",
                    );
                });

                // Act
                const userId =
                    await auditActorContext.getCurrentAuditActorUserIdOrDefault();

                // Assert
                expect(userId).toBe(defaultUserId);
            });

            it("falls back to DEFAULT_USER_ID when no session resolver is registered", async () => {
                // Arrange
                delete globalForAuditActor.auditActorSessionResolver;

                // Act
                const userId =
                    await auditActorContext.getCurrentAuditActorUserIdOrDefault();

                // Assert
                expect(userId).toBe(defaultUserId);
            });

            it("reuses an audit actor storage already registered on globalThis", async () => {
                // Arrange
                const existingStorage = new AsyncLocalStorage<string>();
                globalForAuditActor.auditActorStorage = existingStorage;
                vi.resetModules();
                const { auditActorContext: freshAuditActorContext } =
                    await import("../../audit-actor-context");

                // Act
                const userId = await freshAuditActorContext.runWithUserId(
                    ambientUserId,
                    async () => existingStorage.getStore() ?? "missing",
                );

                // Assert
                expect(userId).toBe(ambientUserId);
                expect(globalForAuditActor.auditActorStorage).toBe(
                    existingStorage,
                );
            });
        });

        describe("failure", () => {
            it("rethrows a session resolver error that is not a request-scope error", async () => {
                // Arrange
                const resolverError = new Error("session store unavailable");
                registerAuditActorSessionResolver(async () => {
                    throw resolverError;
                });

                // Act
                const userIdPromise =
                    auditActorContext.getCurrentAuditActorUserIdOrDefault();

                // Assert
                await expect(userIdPromise).rejects.toBe(resolverError);
            });

            it("throws when DEFAULT_USER_ID is not configured", async () => {
                // Arrange
                vi.stubEnv("DEFAULT_USER_ID", "");
                registerAuditActorSessionResolver(async () => null);

                // Act
                const userIdPromise =
                    auditActorContext.getCurrentAuditActorUserIdOrDefault();

                // Assert
                await expect(userIdPromise).rejects.toBeInstanceOf(
                    EnvironmentConfigurationError,
                );
            });
        });
    });
});
