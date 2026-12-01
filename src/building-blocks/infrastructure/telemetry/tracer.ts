import "server-only";

import {
    type Attributes,
    context,
    type Span,
    SpanStatusCode,
    trace,
} from "@opentelemetry/api";

import { type ApplicationSpanName, toApplicationSpanName } from "./span-names";
import { getObservabilityConfig } from "./telemetry-config";

export function runWithSpan<TResult>(
    name: ApplicationSpanName,
    operation: (span: Span) => Promise<TResult>,
): Promise<TResult>;
export function runWithSpan<TResult>(
    name: ApplicationSpanName,
    attributes: Attributes,
    operation: (span: Span) => Promise<TResult>,
): Promise<TResult>;
export async function runWithSpan<TResult>(
    name: ApplicationSpanName,
    attributesOrOperation: Attributes | ((span: Span) => Promise<TResult>),
    operation?: (span: Span) => Promise<TResult>,
): Promise<TResult> {
    const attributes =
        typeof attributesOrOperation === "function"
            ? undefined
            : attributesOrOperation;
    const spanOperation =
        typeof attributesOrOperation === "function"
            ? attributesOrOperation
            : operation;

    if (!spanOperation) {
        throw new Error("runWithSpan requires an operation.");
    }

    const observabilityConfig = getObservabilityConfig();
    const spanName = toApplicationSpanName(
        observabilityConfig.serviceName,
        name,
    );

    if (!observabilityConfig.enabled) {
        const activeSpan = trace.getActiveSpan();

        if (activeSpan) {
            return spanOperation(activeSpan);
        }

        const nonRecordingSpan = trace
            .getTracer(observabilityConfig.serviceName)
            .startSpan(spanName);

        try {
            return await spanOperation(nonRecordingSpan);
        } finally {
            nonRecordingSpan.end();
        }
    }

    const tracer = trace.getTracer(observabilityConfig.serviceName);
    const span = tracer.startSpan(spanName, {
        attributes,
    });

    try {
        return await context.with(trace.setSpan(context.active(), span), () =>
            spanOperation(span),
        );
    } catch (error) {
        span.recordException(toException(error));
        span.setStatus({
            code: SpanStatusCode.ERROR,
            message: error instanceof Error ? error.message : "Unknown error",
        });
        throw error;
    } finally {
        span.end();
    }
}

function toException(error: unknown): Error {
    if (error instanceof Error) {
        return error;
    }

    return new Error(typeof error === "string" ? error : "Unknown error");
}
