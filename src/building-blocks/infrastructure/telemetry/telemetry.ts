import "server-only";

import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";
import { OTLPMetricExporter } from "@opentelemetry/exporter-metrics-otlp-proto";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-proto";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { PeriodicExportingMetricReader } from "@opentelemetry/sdk-metrics";
import { NodeSDK } from "@opentelemetry/sdk-node";
import {
    ATTR_DEPLOYMENT_ENVIRONMENT_NAME,
    ATTR_SERVICE_NAME,
    ATTR_SERVICE_VERSION,
} from "@opentelemetry/semantic-conventions";

import { getObservabilityConfig } from "./telemetry-config";

const globalForTelemetry = globalThis as unknown as {
    telemetrySdk?: NodeSDK;
    telemetryStartPromise?: Promise<void>;
    telemetryShutdownRegistered?: boolean;
};

export async function initializeTelemetry(): Promise<void> {
    const config = getObservabilityConfig();

    if (!config.enabled) {
        return;
    }

    if (!globalForTelemetry.telemetrySdk) {
        globalForTelemetry.telemetrySdk = createTelemetrySdk(config);
    }

    globalForTelemetry.telemetryStartPromise ??= Promise.resolve(
        globalForTelemetry.telemetrySdk.start(),
    );

    await globalForTelemetry.telemetryStartPromise;
    registerTelemetryShutdown();
}

export async function shutdownTelemetry(): Promise<void> {
    if (!globalForTelemetry.telemetrySdk) {
        return;
    }

    await globalForTelemetry.telemetrySdk.shutdown();
    globalForTelemetry.telemetrySdk = undefined;
    globalForTelemetry.telemetryStartPromise = undefined;
}

function createTelemetrySdk(config: ReturnType<typeof getObservabilityConfig>) {
    const resource = resourceFromAttributes({
        [ATTR_SERVICE_NAME]: config.serviceName,
        [ATTR_SERVICE_VERSION]: config.serviceVersion,
        [ATTR_DEPLOYMENT_ENVIRONMENT_NAME]: config.deploymentEnvironment,
    });

    return new NodeSDK({
        resource,
        autoDetectResources: false,
        instrumentations: [
            getNodeAutoInstrumentations({
                "@opentelemetry/instrumentation-dns": {
                    enabled: false,
                },
                "@opentelemetry/instrumentation-fs": {
                    enabled: false,
                },
                "@opentelemetry/instrumentation-net": {
                    enabled: false,
                },
            }),
        ],
        traceExporter: new OTLPTraceExporter({
            url: `${config.otlpEndpoint.replace(/\/$/, "")}/v1/traces`,
        }),
        metricReader: new PeriodicExportingMetricReader({
            exporter: new OTLPMetricExporter({
                url: `${config.otlpEndpoint.replace(/\/$/, "")}/v1/metrics`,
            }),
            exportIntervalMillis: config.metricExportIntervalMilliseconds,
        }),
    });
}

function registerTelemetryShutdown(): void {
    if (globalForTelemetry.telemetryShutdownRegistered) {
        return;
    }

    globalForTelemetry.telemetryShutdownRegistered = true;

    process.once("beforeExit", () => {
        void shutdownTelemetry();
    });
}
