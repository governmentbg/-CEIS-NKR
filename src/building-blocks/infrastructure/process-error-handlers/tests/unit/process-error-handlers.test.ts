import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../logging", () => ({
    logger: {
        fatal: vi.fn(),
    },
}));

import { logger } from "../../../logging";
import { registerProcessErrorHandlers } from "../../process-error-handlers";

type ProcessErrorHandler = (reason: unknown) => void;

const fatalMock = vi.mocked(logger.fatal);
const registrationFlag = "processErrorHandlersRegistered";

let registeredHandlers: Map<string, ProcessErrorHandler>;
let processOnSpy: ReturnType<typeof vi.spyOn>;

function getRegisteredHandler(event: string): ProcessErrorHandler {
    const handler = registeredHandlers.get(event);

    if (!handler) {
        throw new Error(`No handler registered for "${event}".`);
    }

    return handler;
}

beforeEach(() => {
    vi.clearAllMocks();
    Reflect.deleteProperty(globalThis, registrationFlag);
    registeredHandlers = new Map();
    processOnSpy = vi
        .spyOn(process, "on")
        .mockImplementation((event, handler) => {
            registeredHandlers.set(
                String(event),
                handler as ProcessErrorHandler,
            );
            return process;
        });
});

afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(globalThis, registrationFlag);
});

describe("registerProcessErrorHandlers", () => {
    describe("success", () => {
        it("registers the uncaught exception and unhandled rejection handlers only once", () => {
            // Act
            registerProcessErrorHandlers();
            registerProcessErrorHandlers();

            // Assert
            expect(processOnSpy).toHaveBeenCalledTimes(2);
            expect([...registeredHandlers.keys()]).toEqual([
                "uncaughtException",
                "unhandledRejection",
            ]);
        });

        it("logs an uncaught exception as fatal", () => {
            // Arrange
            const error = new Error("boom");
            registerProcessErrorHandlers();

            // Act
            getRegisteredHandler("uncaughtException")(error);

            // Assert
            expect(fatalMock).toHaveBeenCalledWith(
                error,
                "process.uncaught_exception",
            );
        });

        it("logs an unhandled rejection carrying an error as that error", () => {
            // Arrange
            const reason = new Error("rejected");
            registerProcessErrorHandlers();

            // Act
            getRegisteredHandler("unhandledRejection")(reason);

            // Assert
            expect(fatalMock).toHaveBeenCalledWith(
                reason,
                "process.unhandled_rejection",
            );
        });

        it("wraps an unhandled rejection carrying a string in an error with that message", () => {
            // Arrange
            const reason = "rejected as text";
            registerProcessErrorHandlers();

            // Act
            getRegisteredHandler("unhandledRejection")(reason);

            // Assert
            const [loggedError, event] = fatalMock.mock.calls[0];
            expect(loggedError).toBeInstanceOf(Error);
            expect((loggedError as Error).message).toBe(reason);
            expect(event).toBe("process.unhandled_rejection");
        });

        it("wraps an unhandled rejection carrying any other value in an unknown rejection error", () => {
            // Arrange
            const reason = { code: 42 };
            registerProcessErrorHandlers();

            // Act
            getRegisteredHandler("unhandledRejection")(reason);

            // Assert
            const [loggedError, event] = fatalMock.mock.calls[0];
            expect(loggedError).toBeInstanceOf(Error);
            expect((loggedError as Error).message).toBe("Unknown rejection");
            expect(event).toBe("process.unhandled_rejection");
        });
    });
});
