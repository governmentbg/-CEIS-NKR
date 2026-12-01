import "server-only";

import {
    environmentVariableNames,
    getRequiredEnvironmentValue,
} from "../environment";
import { getCurrentTraceContext } from "../telemetry/trace-context";

import type { LogContext } from "./log-context";
import { type LogLevel, parseLogLevel, shouldLog } from "./log-level";
import { redactLogData } from "./redact-log-data";

export type Logger = {
    debug(message: string, context?: LogContext): void;
    info(message: string, context?: LogContext): void;
    warn(message: string, context?: LogContext): void;
    error(error: unknown, message: string, context?: LogContext): void;
    fatal(error: unknown, message: string, context?: LogContext): void;
};

export const logger: Logger = {
    debug(message, context): void {
        writeLog("debug", message, context);
    },

    info(message, context): void {
        writeLog("info", message, context);
    },

    warn(message, context): void {
        writeLog("warn", message, context);
    },

    error(error, message, context): void {
        writeLog("error", message, {
            ...context,
            error,
        });
    },

    fatal(error, message, context): void {
        writeLog("fatal", message, {
            ...context,
            error,
        });
    },
};

function writeLog(
    level: LogLevel,
    message: string,
    context: LogContext = {},
): void {
    const minimumLevel = parseLogLevel(
        getRequiredEnvironmentValue(environmentVariableNames.logLevel),
    );

    if (!shouldLog(level, minimumLevel)) {
        return;
    }

    const traceContext = getCurrentTraceContext();
    const redactedContext = redactLogData(context);
    const payload = {
        timestamp: new Date().toISOString(),
        level,
        service_name: getRequiredEnvironmentValue(
            environmentVariableNames.appName,
        ),
        service_version: getRequiredEnvironmentValue(
            environmentVariableNames.appVersion,
        ),
        deployment_environment: getRequiredEnvironmentValue(
            environmentVariableNames.appEnvironment,
        ),
        message,
        ...(traceContext
            ? {
                  trace_id: traceContext.traceId,
                  span_id: traceContext.spanId,
              }
            : {}),
        ...(typeof redactedContext === "object" && redactedContext !== null
            ? redactedContext
            : { context: redactedContext }),
    };

    const serializedPayload = JSON.stringify(payload);

    if (level === "error" || level === "fatal") {
        console.error(serializedPayload);
        return;
    }

    console.log(serializedPayload);
}
