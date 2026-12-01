import type { Instrumentation } from "next";

export async function register(): Promise<void> {
    if (process.env.NEXT_RUNTIME === "edge") {
        return;
    }

    const [
        { initializeTelemetry },
        { logger },
        { registerProcessErrorHandlers },
    ] = await Promise.all([
        import("@/building-blocks/infrastructure/telemetry"),
        import("@/building-blocks/infrastructure/logging"),
        import("@/building-blocks/infrastructure/process-error-handlers"),
    ]);

    registerProcessErrorHandlers();

    try {
        await initializeTelemetry();
    } catch (error) {
        logger.error(error, "telemetry.initialize_failed");
    }
}

export const onRequestError: Instrumentation.onRequestError = async (
    error,
    request,
    context,
) => {
    const { logger } = await import("@/building-blocks/infrastructure/logging");

    logger.error(error, "next.request_error", {
        method: request.method,
        path: request.path,
        routePath: context.routePath,
        routerKind: context.routerKind,
        routeType: context.routeType,
        renderSource: context.renderSource,
    });
};
