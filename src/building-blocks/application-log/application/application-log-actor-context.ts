import "server-only";

import { AsyncLocalStorage } from "node:async_hooks";

export type ApplicationLogActor = {
    readonly userId: string;
    readonly ipAddress: string | null;
};

const globalForApplicationLogActor = globalThis as unknown as {
    applicationLogActorStorage?: AsyncLocalStorage<ApplicationLogActor>;
};

if (!globalForApplicationLogActor.applicationLogActorStorage) {
    globalForApplicationLogActor.applicationLogActorStorage =
        new AsyncLocalStorage<ApplicationLogActor>();
}

const applicationLogActorStorage =
    globalForApplicationLogActor.applicationLogActorStorage;

function runWithActor<T>(
    actor: ApplicationLogActor,
    work: () => Promise<T>,
): Promise<T> {
    return applicationLogActorStorage.run(actor, work);
}

function getCurrentActor(): ApplicationLogActor | undefined {
    return applicationLogActorStorage.getStore();
}

export const applicationLogActorContext = {
    getCurrentActor,
    runWithActor,
};
