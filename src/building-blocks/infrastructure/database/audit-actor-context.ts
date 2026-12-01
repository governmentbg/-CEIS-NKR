import "server-only";

import { AsyncLocalStorage } from "node:async_hooks";

import {
    environmentVariableNames,
    getRequiredEnvironmentValue,
} from "../environment";

type SessionUserIdResolver = () => Promise<string | null>;

const globalForAuditActor = globalThis as unknown as {
    auditActorStorage?: AsyncLocalStorage<string>;
    auditActorSessionResolver?: SessionUserIdResolver;
};

if (!globalForAuditActor.auditActorStorage) {
    globalForAuditActor.auditActorStorage = new AsyncLocalStorage<string>();
}

const auditActorStorage = globalForAuditActor.auditActorStorage;

export function registerAuditActorSessionResolver(
    resolver: SessionUserIdResolver,
): void {
    globalForAuditActor.auditActorSessionResolver = resolver;
}

function getCurrentAuditActorUserId(): string | undefined {
    return auditActorStorage.getStore();
}

function runWithAuditActorUserId<T>(
    userId: string,
    work: () => Promise<T>,
): Promise<T> {
    return auditActorStorage.run(userId, work);
}

async function getCurrentAuditActorUserIdOrDefault(): Promise<string> {
    const currentAuditActorUserId = getCurrentAuditActorUserId();

    if (currentAuditActorUserId) {
        return currentAuditActorUserId;
    }

    if (globalForAuditActor.auditActorSessionResolver) {
        try {
            const userId =
                await globalForAuditActor.auditActorSessionResolver();

            if (userId) {
                return userId;
            }
        } catch (error) {
            if (!isMissingRequestScopeError(error)) {
                throw error;
            }
        }
    }

    return getRequiredEnvironmentValue(environmentVariableNames.defaultUserId);
}

function isMissingRequestScopeError(error: unknown): boolean {
    return (
        error instanceof Error &&
        error.message.includes("outside a request scope")
    );
}

export const auditActorContext = {
    getCurrentAuditActorUserIdOrDefault,
    runWithUserId: runWithAuditActorUserId,
};
