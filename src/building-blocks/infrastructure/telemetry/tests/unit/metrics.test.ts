import { beforeEach, describe, expect, it, vi } from "vitest";

const getMeterMock = vi.hoisted(() => vi.fn());
const observabilityConfig = vi.hoisted(() => ({ serviceName: "nkr-app" }));

vi.mock("@opentelemetry/api", () => ({
    metrics: { getMeter: getMeterMock },
}));
vi.mock("../../telemetry-config", () => ({
    getObservabilityConfig: () => observabilityConfig,
}));

import { getApplicationMeter } from "../../metrics";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("getApplicationMeter", () => {
    describe("success", () => {
        it("returns the meter registered under the configured service name", () => {
            // Arrange
            const meter = { createCounter: vi.fn() };
            getMeterMock.mockReturnValue(meter);

            // Act
            const result = getApplicationMeter();

            // Assert
            expect(getMeterMock).toHaveBeenCalledWith(
                observabilityConfig.serviceName,
            );
            expect(result).toBe(meter);
        });
    });
});
