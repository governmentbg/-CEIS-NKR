import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../telemetry/trace-context", () => ({
    getCurrentTraceContext: vi.fn(),
}));

import { getCurrentTraceContext } from "../../../telemetry/trace-context";
import { logger } from "../../logger";

const getCurrentTraceContextMock = vi.mocked(getCurrentTraceContext);

const now = new Date("2026-10-14T08:30:00.000Z");
const appName = "nkr-test";
const appVersion = "1.2.3";
const appEnvironment = "testing";

function stubLoggingEnvironment(logLevel: string): void {
    vi.stubEnv("LOG_LEVEL", logLevel);
    vi.stubEnv("APP_NAME", appName);
    vi.stubEnv("APP_VERSION", appVersion);
    vi.stubEnv("APP_ENV", appEnvironment);
}

function parseWrittenEntry(write: { mock: { calls: unknown[][] } }): unknown {
    return JSON.parse(String(write.mock.calls[0]?.[0]));
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    getCurrentTraceContextMock.mockReset();
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

describe("logger.info", () => {
    describe("success", () => {
        it("writes the entry with the active trace ids to standard output", () => {
            // Arrange
            stubLoggingEnvironment("info");
            const traceContext = { traceId: "trace-1", spanId: "span-1" };
            getCurrentTraceContextMock.mockReturnValue(traceContext);
            const consoleLog = vi
                .spyOn(console, "log")
                .mockImplementation(() => undefined);
            const message = "Procedure published";
            const procedureId = "42";

            // Act
            logger.info(message, { procedureId });

            // Assert
            expect(consoleLog).toHaveBeenCalledTimes(1);
            expect(parseWrittenEntry(consoleLog)).toEqual({
                timestamp: now.toISOString(),
                level: "info",
                service_name: appName,
                service_version: appVersion,
                deployment_environment: appEnvironment,
                message,
                trace_id: traceContext.traceId,
                span_id: traceContext.spanId,
                procedure_id: procedureId,
            });
        });

        it("keeps a primitive context under the context key", () => {
            // Arrange
            stubLoggingEnvironment("info");
            getCurrentTraceContextMock.mockReturnValue(undefined);
            const consoleLog = vi
                .spyOn(console, "log")
                .mockImplementation(() => undefined);
            const message = "Export started";
            const context = "nightly";

            // Act
            logger.info(message, context as never);

            // Assert
            expect(parseWrittenEntry(consoleLog)).toEqual(
                expect.objectContaining({ message, context }),
            );
        });
    });
});

describe("logger.fatal", () => {
    describe("success", () => {
        it("writes the entry with the serialized error to standard error", () => {
            // Arrange
            stubLoggingEnvironment("error");
            getCurrentTraceContextMock.mockReturnValue(undefined);
            const consoleError = vi
                .spyOn(console, "error")
                .mockImplementation(() => undefined);
            const error = new Error("Database unreachable");
            const message = "Worker stopped";

            // Act
            logger.fatal(error, message);

            // Assert
            expect(consoleError).toHaveBeenCalledTimes(1);
            expect(parseWrittenEntry(consoleError)).toEqual({
                timestamp: now.toISOString(),
                level: "fatal",
                service_name: appName,
                service_version: appVersion,
                deployment_environment: appEnvironment,
                message,
                error: {
                    name: error.name,
                    message: error.message,
                    stack: error.stack,
                },
            });
        });
    });
});
