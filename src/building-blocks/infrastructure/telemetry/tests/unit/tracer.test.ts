import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const observabilityConfig = vi.hoisted(() => ({ enabled: true }));

vi.mock("../../telemetry-config", () => ({
    getObservabilityConfig: () => ({
        enabled: observabilityConfig.enabled,
        serviceName: "nkr-app",
    }),
}));

import {
    type Span,
    SpanStatusCode,
    type Tracer,
    trace,
} from "@opentelemetry/api";

import { applicationSpanNames } from "../../span-names";
import { runWithSpan } from "../../tracer";

const spanName = `nkr-app.${applicationSpanNames.databaseTransaction}`;
const attributes = { "queue.name": "domain-events" };

type SpanDouble = {
    recordException: ReturnType<typeof vi.fn>;
    setStatus: ReturnType<typeof vi.fn>;
    end: ReturnType<typeof vi.fn>;
};

function createSpan(): SpanDouble & Span {
    return {
        recordException: vi.fn(),
        setStatus: vi.fn(),
        end: vi.fn(),
    } as unknown as SpanDouble & Span;
}

let startSpanMock: ReturnType<typeof vi.fn>;
let getActiveSpanMock: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
    observabilityConfig.enabled = true;
    startSpanMock = vi.fn();
    vi.spyOn(trace, "getTracer").mockReturnValue({
        startSpan: startSpanMock,
    } as unknown as Tracer);
    getActiveSpanMock = vi
        .spyOn(trace, "getActiveSpan")
        .mockReturnValue(undefined);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("runWithSpan", () => {
    describe("success", () => {
        it("starts a span with the given attributes, runs the operation inside it and ends it", async () => {
            // Arrange
            const span = createSpan();
            startSpanMock.mockReturnValue(span);

            // Act
            const result = await runWithSpan(
                applicationSpanNames.databaseTransaction,
                attributes,
                async (operationSpan) =>
                    operationSpan === span ? "done" : "unexpected",
            );

            // Assert
            expect(startSpanMock).toHaveBeenCalledWith(spanName, {
                attributes,
            });
            expect(result).toBe("done");
            expect(span.end).toHaveBeenCalledTimes(1);
            expect(span.recordException).not.toHaveBeenCalled();
        });

        it("starts a span without attributes when the operation is the only argument", async () => {
            // Arrange
            const span = createSpan();
            startSpanMock.mockReturnValue(span);

            // Act
            await runWithSpan(
                applicationSpanNames.databaseTransaction,
                async () => "done",
            );

            // Assert
            expect(startSpanMock).toHaveBeenCalledWith(spanName, {
                attributes: undefined,
            });
            expect(span.end).toHaveBeenCalledTimes(1);
        });

        it("runs the operation in the active span without starting a new one when telemetry is disabled", async () => {
            // Arrange
            observabilityConfig.enabled = false;
            const activeSpan = createSpan();
            getActiveSpanMock.mockReturnValue(activeSpan);

            // Act
            const result = await runWithSpan(
                applicationSpanNames.databaseTransaction,
                async (span) => (span === activeSpan ? "reused" : "new"),
            );

            // Assert
            expect(result).toBe("reused");
            expect(startSpanMock).not.toHaveBeenCalled();
            expect(activeSpan.end).not.toHaveBeenCalled();
        });

        it("starts and ends a non-recording span when telemetry is disabled and no span is active", async () => {
            // Arrange
            observabilityConfig.enabled = false;
            const nonRecordingSpan = createSpan();
            startSpanMock.mockReturnValue(nonRecordingSpan);

            // Act
            const result = await runWithSpan(
                applicationSpanNames.databaseTransaction,
                async (span) =>
                    span === nonRecordingSpan ? "isolated" : "other",
            );

            // Assert
            expect(result).toBe("isolated");
            expect(startSpanMock).toHaveBeenCalledWith(spanName);
            expect(nonRecordingSpan.end).toHaveBeenCalledTimes(1);
        });
    });

    describe("failure", () => {
        it("requires an operation", async () => {
            // Arrange
            const missingOperation = undefined as never;

            // Act
            const run = runWithSpan(
                applicationSpanNames.databaseTransaction,
                attributes,
                missingOperation,
            );

            // Assert
            await expect(run).rejects.toThrow(
                "runWithSpan requires an operation.",
            );
            expect(startSpanMock).not.toHaveBeenCalled();
        });

        it("records the error on the span, sets an error status and rethrows it", async () => {
            // Arrange
            const span = createSpan();
            startSpanMock.mockReturnValue(span);
            const failure = new Error("transaction aborted");

            // Act
            const run = runWithSpan(
                applicationSpanNames.databaseTransaction,
                async () => {
                    throw failure;
                },
            );

            // Assert
            await expect(run).rejects.toBe(failure);
            expect(span.recordException).toHaveBeenCalledWith(failure);
            expect(span.setStatus).toHaveBeenCalledWith({
                code: SpanStatusCode.ERROR,
                message: "transaction aborted",
            });
            expect(span.end).toHaveBeenCalledTimes(1);
        });

        it("wraps a thrown string in an error and reports an unknown error status", async () => {
            // Arrange
            const span = createSpan();
            startSpanMock.mockReturnValue(span);

            // Act
            const run = runWithSpan(
                applicationSpanNames.databaseTransaction,
                async () => {
                    throw "lock wait timeout";
                },
            );

            // Assert
            await expect(run).rejects.toBe("lock wait timeout");
            expect(span.recordException).toHaveBeenCalledWith(
                new Error("lock wait timeout"),
            );
            expect(span.setStatus).toHaveBeenCalledWith({
                code: SpanStatusCode.ERROR,
                message: "Unknown error",
            });
        });

        it("wraps any other thrown value in an unknown error", async () => {
            // Arrange
            const span = createSpan();
            startSpanMock.mockReturnValue(span);

            // Act
            const run = runWithSpan(
                applicationSpanNames.databaseTransaction,
                async () => {
                    throw 42;
                },
            );

            // Assert
            await expect(run).rejects.toBe(42);
            expect(span.recordException).toHaveBeenCalledWith(
                new Error("Unknown error"),
            );
            expect(span.setStatus).toHaveBeenCalledWith({
                code: SpanStatusCode.ERROR,
                message: "Unknown error",
            });
        });

        it("ends the non-recording span when the operation fails and telemetry is disabled", async () => {
            // Arrange
            observabilityConfig.enabled = false;
            const nonRecordingSpan = createSpan();
            startSpanMock.mockReturnValue(nonRecordingSpan);
            const failure = new Error("query failed");

            // Act
            const run = runWithSpan(
                applicationSpanNames.databaseTransaction,
                async () => {
                    throw failure;
                },
            );

            // Assert
            await expect(run).rejects.toBe(failure);
            expect(nonRecordingSpan.end).toHaveBeenCalledTimes(1);
        });
    });
});
