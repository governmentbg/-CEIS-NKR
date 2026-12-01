import "server-only";

import { context, propagation, trace } from "@opentelemetry/api";

export type CurrentTraceContext = {
    readonly traceId: string;
    readonly spanId: string;
};

export type TraceContextCarrier = Record<string, string>;

export function getCurrentTraceContext(): CurrentTraceContext | undefined {
    const activeSpan = trace.getActiveSpan();

    if (!activeSpan) {
        return undefined;
    }

    const spanContext = activeSpan.spanContext();

    if (!spanContext.traceId || !spanContext.spanId) {
        return undefined;
    }

    return {
        traceId: spanContext.traceId,
        spanId: spanContext.spanId,
    };
}

export function injectTraceContext(
    carrier: TraceContextCarrier = {},
): TraceContextCarrier {
    propagation.inject(context.active(), carrier);
    return carrier;
}

export function extractTraceContext<T>(
    carrier: TraceContextCarrier | undefined,
    callback: () => T,
): T {
    if (!carrier) {
        return callback();
    }

    return context.with(
        propagation.extract(context.active(), carrier),
        callback,
    );
}
