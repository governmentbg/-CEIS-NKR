import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
    initializeTelemetryMock,
    registerProcessErrorHandlersMock,
    loggerMock,
} = vi.hoisted(() => ({
    initializeTelemetryMock: vi.fn(),
    registerProcessErrorHandlersMock: vi.fn(),
    loggerMock: {
        error: vi.fn(),
    },
}));

vi.mock("@/building-blocks/infrastructure/telemetry", () => ({
    initializeTelemetry: initializeTelemetryMock,
}));

vi.mock("@/building-blocks/infrastructure/logging", () => ({
    logger: loggerMock,
}));

vi.mock("@/building-blocks/infrastructure/process-error-handlers", () => ({
    registerProcessErrorHandlers: registerProcessErrorHandlersMock,
}));

import { onRequestError, register } from "@/instrumentation";

beforeEach(() => {
    vi.clearAllMocks();
    initializeTelemetryMock.mockResolvedValue(undefined);
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("register", () => {
    describe("success", () => {
        it("does nothing on the edge runtime", async () => {
            // Arrange
            vi.stubEnv("NEXT_RUNTIME", "edge");

            // Act
            await register();

            // Assert
            expect(registerProcessErrorHandlersMock).not.toHaveBeenCalled();
            expect(initializeTelemetryMock).not.toHaveBeenCalled();
            expect(loggerMock.error).not.toHaveBeenCalled();
        });

        it("registers the process error handlers and initializes telemetry on the node runtime", async () => {
            // Arrange
            vi.stubEnv("NEXT_RUNTIME", "nodejs");

            // Act
            await register();

            // Assert
            expect(registerProcessErrorHandlersMock).toHaveBeenCalledTimes(1);
            expect(initializeTelemetryMock).toHaveBeenCalledTimes(1);
            expect(loggerMock.error).not.toHaveBeenCalled();
        });

        it("logs a telemetry initialization failure without failing registration", async () => {
            // Arrange
            vi.stubEnv("NEXT_RUNTIME", "nodejs");
            const telemetryError = new Error("exporter unreachable");
            initializeTelemetryMock.mockRejectedValue(telemetryError);

            // Act
            const registration = register();

            // Assert
            await expect(registration).resolves.toBeUndefined();
            expect(registerProcessErrorHandlersMock).toHaveBeenCalledTimes(1);
            expect(loggerMock.error).toHaveBeenCalledWith(
                telemetryError,
                "telemetry.initialize_failed",
            );
        });
    });
});

describe("onRequestError", () => {
    describe("success", () => {
        it("logs the request error with the request and route context", async () => {
            // Arrange
            const error = new Error("render failed");
            const request = {
                method: "GET",
                path: "/procedures/1",
                headers: {},
            };
            const context = {
                routePath: "/procedures/[id]",
                routerKind: "App Router",
                routeType: "render",
                renderSource: "react-server-components",
            };

            // Act
            await onRequestError(
                error,
                request as Parameters<typeof onRequestError>[1],
                context as Parameters<typeof onRequestError>[2],
            );

            // Assert
            expect(loggerMock.error).toHaveBeenCalledWith(
                error,
                "next.request_error",
                {
                    method: request.method,
                    path: request.path,
                    routePath: context.routePath,
                    routerKind: context.routerKind,
                    routeType: context.routeType,
                    renderSource: context.renderSource,
                },
            );
        });
    });
});
