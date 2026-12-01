import "server-only";

import { logger } from "../logging";

const globalForProcessErrorHandlers = globalThis as unknown as {
    processErrorHandlersRegistered?: boolean;
};

export function registerProcessErrorHandlers(): void {
    if (globalForProcessErrorHandlers.processErrorHandlersRegistered) {
        return;
    }

    globalForProcessErrorHandlers.processErrorHandlersRegistered = true;

    process.on("uncaughtException", (error) => {
        logger.fatal(error, "process.uncaught_exception");
    });

    process.on("unhandledRejection", (reason) => {
        logger.fatal(toError(reason), "process.unhandled_rejection");
    });
}

function toError(reason: unknown): Error {
    if (reason instanceof Error) {
        return reason;
    }

    return new Error(typeof reason === "string" ? reason : "Unknown rejection");
}
