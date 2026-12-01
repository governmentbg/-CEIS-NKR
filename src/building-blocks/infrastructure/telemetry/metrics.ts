import "server-only";

import { metrics } from "@opentelemetry/api";

import { getObservabilityConfig } from "./telemetry-config";

export function getApplicationMeter() {
    return metrics.getMeter(getObservabilityConfig().serviceName);
}
