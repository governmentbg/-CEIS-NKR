import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sdk = vi.hoisted(() => ({
    config: {
        enabled: true,
        serviceName: "nkr-app",
        serviceVersion: "1.4.2",
        deploymentEnvironment: "staging",
        otlpEndpoint: "http://otel-collector:4318/",
        metricExportIntervalMilliseconds: 15_000,
    },
    nodeSdkConstructed: vi.fn(),
    sdkStart: vi.fn(),
    sdkShutdown: vi.fn(),
    traceExporterCreated: vi.fn(),
    metricExporterCreated: vi.fn(),
    metricReaderCreated: vi.fn(),
    resourceFromAttributes: vi.fn(),
    getNodeAutoInstrumentations: vi.fn(),
}));

vi.mock("../../telemetry-config", () => ({
    getObservabilityConfig: () => sdk.config,
}));
vi.mock("@opentelemetry/auto-instrumentations-node", () => ({
    getNodeAutoInstrumentations: sdk.getNodeAutoInstrumentations,
}));
vi.mock("@opentelemetry/exporter-trace-otlp-proto", () => ({
    OTLPTraceExporter: class {
        constructor(options: unknown) {
            sdk.traceExporterCreated(options);
        }
    },
}));
vi.mock("@opentelemetry/exporter-metrics-otlp-proto", () => ({
    OTLPMetricExporter: class {
        constructor(options: unknown) {
            sdk.metricExporterCreated(options);
        }
    },
}));
vi.mock("@opentelemetry/sdk-metrics", () => ({
    PeriodicExportingMetricReader: class {
        constructor(options: unknown) {
            sdk.metricReaderCreated(options);
        }
    },
}));
vi.mock("@opentelemetry/resources", () => ({
    resourceFromAttributes: sdk.resourceFromAttributes,
}));
vi.mock("@opentelemetry/sdk-node", () => ({
    NodeSDK: class {
        readonly start = sdk.sdkStart;
        readonly shutdown = sdk.sdkShutdown;

        constructor(options: unknown) {
            sdk.nodeSdkConstructed(options);
        }
    },
}));

import {
    ATTR_DEPLOYMENT_ENVIRONMENT_NAME,
    ATTR_SERVICE_NAME,
    ATTR_SERVICE_VERSION,
} from "@opentelemetry/semantic-conventions";

import { initializeTelemetry, shutdownTelemetry } from "../../telemetry";

const globalState = globalThis as unknown as Record<string, unknown>;
const telemetryGlobalKeys = [
    "telemetrySdk",
    "telemetryStartPromise",
    "telemetryShutdownRegistered",
];

function resetTelemetryGlobals(): void {
    for (const key of telemetryGlobalKeys) {
        Reflect.deleteProperty(globalState, key);
    }
}

beforeEach(() => {
    vi.clearAllMocks();
    resetTelemetryGlobals();
    sdk.config.enabled = true;
    sdk.sdkStart.mockResolvedValue(undefined);
    sdk.sdkShutdown.mockResolvedValue(undefined);
    sdk.getNodeAutoInstrumentations.mockReturnValue([]);
    sdk.resourceFromAttributes.mockImplementation(
        (attributes: unknown) => attributes,
    );
});

afterEach(() => {
    vi.restoreAllMocks();
    resetTelemetryGlobals();
});

describe("initializeTelemetry", () => {
    describe("success", () => {
        it("does not create or start an SDK when observability is disabled", async () => {
            // Arrange
            sdk.config.enabled = false;

            // Act
            await initializeTelemetry();

            // Assert
            expect(sdk.nodeSdkConstructed).not.toHaveBeenCalled();
            expect(sdk.sdkStart).not.toHaveBeenCalled();
        });

        it("creates the SDK from the service identity, exporter settings and instrumentation config, then starts it", async () => {
            // Arrange
            const processOnce = vi
                .spyOn(process, "once")
                .mockImplementation(() => process);

            // Act
            await initializeTelemetry();

            // Assert
            expect(sdk.resourceFromAttributes).toHaveBeenCalledWith({
                [ATTR_SERVICE_NAME]: "nkr-app",
                [ATTR_SERVICE_VERSION]: "1.4.2",
                [ATTR_DEPLOYMENT_ENVIRONMENT_NAME]: "staging",
            });
            expect(sdk.traceExporterCreated).toHaveBeenCalledWith({
                url: "http://otel-collector:4318/v1/traces",
            });
            expect(sdk.metricExporterCreated).toHaveBeenCalledWith({
                url: "http://otel-collector:4318/v1/metrics",
            });
            expect(sdk.metricReaderCreated).toHaveBeenCalledWith({
                exporter: expect.any(Object),
                exportIntervalMillis: 15_000,
            });
            expect(sdk.getNodeAutoInstrumentations).toHaveBeenCalledWith({
                "@opentelemetry/instrumentation-dns": { enabled: false },
                "@opentelemetry/instrumentation-fs": { enabled: false },
                "@opentelemetry/instrumentation-net": { enabled: false },
            });
            expect(sdk.nodeSdkConstructed).toHaveBeenCalledTimes(1);
            expect(sdk.sdkStart).toHaveBeenCalledTimes(1);
            expect(processOnce).toHaveBeenCalledWith(
                "beforeExit",
                expect.any(Function),
            );
        });

        it("reuses the running SDK and registers the exit hook only once when initialized again", async () => {
            // Arrange
            const processOnce = vi
                .spyOn(process, "once")
                .mockImplementation(() => process);

            // Act
            await initializeTelemetry();
            await initializeTelemetry();

            // Assert
            expect(sdk.nodeSdkConstructed).toHaveBeenCalledTimes(1);
            expect(sdk.sdkStart).toHaveBeenCalledTimes(1);
            expect(processOnce).toHaveBeenCalledTimes(1);
        });

        it("shuts the SDK down when the process is about to exit", async () => {
            // Arrange
            let exitHandler: (() => void) | undefined;
            vi.spyOn(process, "once").mockImplementation(
                (_event: string | symbol, listener: () => void) => {
                    exitHandler = listener;
                    return process;
                },
            );
            await initializeTelemetry();

            // Act
            exitHandler?.();

            // Assert
            expect(sdk.sdkShutdown).toHaveBeenCalledTimes(1);
        });
    });
});

describe("shutdownTelemetry", () => {
    describe("success", () => {
        it("does nothing when no SDK was started", async () => {
            // Act
            await shutdownTelemetry();

            // Assert
            expect(sdk.sdkShutdown).not.toHaveBeenCalled();
        });

        it("shuts the running SDK down and forgets it so a later initialization starts a new one", async () => {
            // Arrange
            vi.spyOn(process, "once").mockImplementation(() => process);
            await initializeTelemetry();

            // Act
            await shutdownTelemetry();
            await initializeTelemetry();

            // Assert
            expect(sdk.sdkShutdown).toHaveBeenCalledTimes(1);
            expect(sdk.nodeSdkConstructed).toHaveBeenCalledTimes(2);
            expect(sdk.sdkStart).toHaveBeenCalledTimes(2);
        });
    });
});
