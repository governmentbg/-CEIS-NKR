import "server-only";

import {
    environmentVariableNames,
    getRequiredBooleanEnvironmentValue,
    getRequiredEnvironmentValue,
    getRequiredPositiveIntegerEnvironmentValue,
} from "../environment";

export type ObservabilityConfig = {
    readonly enabled: boolean;
    readonly serviceName: string;
    readonly serviceVersion: string;
    readonly deploymentEnvironment: string;
    readonly otlpEndpoint: string;
    readonly metricExportIntervalMilliseconds: number;
};

export function getObservabilityConfig(): ObservabilityConfig {
    return {
        enabled: getRequiredBooleanEnvironmentValue(
            environmentVariableNames.observabilityEnabled,
        ),
        serviceName: getRequiredEnvironmentValue(
            environmentVariableNames.appName,
        ),
        serviceVersion: getRequiredEnvironmentValue(
            environmentVariableNames.appVersion,
        ),
        deploymentEnvironment: getRequiredEnvironmentValue(
            environmentVariableNames.appEnvironment,
        ),
        otlpEndpoint: getRequiredEnvironmentValue(
            environmentVariableNames.otelExporterOtlpEndpoint,
        ),
        metricExportIntervalMilliseconds:
            getRequiredPositiveIntegerEnvironmentValue(
                environmentVariableNames.otelMetricExportIntervalMilliseconds,
            ),
    };
}
