import { context, propagation, type Span, trace } from "@opentelemetry/api";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    extractTraceContext,
    getCurrentTraceContext,
    injectTraceContext,
} from "../../trace-context";

const traceId = "4bf92f3577b34da6a3ce929d0e0e4736";
const spanId = "00f067aa0ba902b7";

function activeSpanWith(spanContext: { traceId: string; spanId: string }) {
    return { spanContext: () => spanContext } as unknown as Span;
}

beforeEach(() => {
    vi.spyOn(trace, "getActiveSpan").mockReturnValue(undefined);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("getCurrentTraceContext", () => {
    describe("success", () => {
        it("returns the trace and span ids of the active span", () => {
            // Arrange
            vi.mocked(trace.getActiveSpan).mockReturnValue(
                activeSpanWith({ traceId, spanId }),
            );

            // Act
            const current = getCurrentTraceContext();

            // Assert
            expect(current).toEqual({ traceId, spanId });
        });

        it("returns undefined when no span is active", () => {
            // Act
            const current = getCurrentTraceContext();

            // Assert
            expect(current).toBeUndefined();
        });

        it("returns undefined when the active span has no trace id", () => {
            // Arrange
            vi.mocked(trace.getActiveSpan).mockReturnValue(
                activeSpanWith({ traceId: "", spanId }),
            );

            // Act
            const current = getCurrentTraceContext();

            // Assert
            expect(current).toBeUndefined();
        });

        it("returns undefined when the active span has no span id", () => {
            // Arrange
            vi.mocked(trace.getActiveSpan).mockReturnValue(
                activeSpanWith({ traceId, spanId: "" }),
            );

            // Act
            const current = getCurrentTraceContext();

            // Assert
            expect(current).toBeUndefined();
        });
    });
});

describe("injectTraceContext", () => {
    describe("success", () => {
        it("writes the active context into a new carrier when none is given", () => {
            // Arrange
            const injectSpy = vi
                .spyOn(propagation, "inject")
                .mockImplementation((_context, carrier) => {
                    (carrier as Record<string, string>).traceparent =
                        `00-${traceId}-${spanId}-01`;
                });

            // Act
            const carrier = injectTraceContext();

            // Assert
            expect(injectSpy).toHaveBeenCalledWith(context.active(), carrier);
            expect(carrier).toEqual({
                traceparent: `00-${traceId}-${spanId}-01`,
            });
        });

        it("writes the active context into the carrier it is given and returns that carrier", () => {
            // Arrange
            const existing = { baggage: "tenant=concedent" };
            vi.spyOn(propagation, "inject").mockImplementation(
                (_context, carrier) => {
                    (carrier as Record<string, string>).traceparent =
                        `00-${traceId}-${spanId}-01`;
                },
            );

            // Act
            const carrier = injectTraceContext(existing);

            // Assert
            expect(carrier).toBe(existing);
            expect(carrier).toEqual({
                baggage: "tenant=concedent",
                traceparent: `00-${traceId}-${spanId}-01`,
            });
        });
    });
});

describe("extractTraceContext", () => {
    describe("success", () => {
        it("runs the callback in the context extracted from the carrier", () => {
            // Arrange
            const carrier = { traceparent: `00-${traceId}-${spanId}-01` };
            const extractedContext = context
                .active()
                .setValue(Symbol("extracted"), "marker");
            const extractSpy = vi
                .spyOn(propagation, "extract")
                .mockReturnValue(extractedContext);
            const contextWithSpy = vi
                .spyOn(context, "with")
                .mockImplementation((_context, operation) => operation());
            const callback = vi.fn(() => "completed");

            // Act
            const result = extractTraceContext(carrier, callback);

            // Assert
            expect(extractSpy).toHaveBeenCalledWith(context.active(), carrier);
            expect(contextWithSpy).toHaveBeenCalledWith(
                extractedContext,
                callback,
            );
            expect(result).toBe("completed");
        });

        it("runs the callback in the current context when there is no carrier", () => {
            // Arrange
            const extractSpy = vi.spyOn(propagation, "extract");
            const callback = vi.fn(() => "completed");

            // Act
            const result = extractTraceContext(undefined, callback);

            // Assert
            expect(result).toBe("completed");
            expect(callback).toHaveBeenCalledTimes(1);
            expect(extractSpy).not.toHaveBeenCalled();
        });
    });
});
