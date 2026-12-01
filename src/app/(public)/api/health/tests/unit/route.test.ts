import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as health from "@/building-blocks/infrastructure/health";
import { GET } from "../../route";

const getSystemHealth = vi.fn();

beforeEach(() => {
    getSystemHealth.mockReset();
    vi.spyOn(health, "getSystemHealth").mockImplementation(getSystemHealth);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("GET health", () => {
    describe("success", () => {
        it("answers 200 with the component statuses when every component is up", async () => {
            // Arrange
            const systemHealth = {
                status: "up",
                checks: { database: "up", email: "up" },
            };
            getSystemHealth.mockResolvedValue(systemHealth);

            // Act
            const response = await GET();

            // Assert
            expect(response.status).toBe(200);
            expect(response.headers.get("Cache-Control")).toBe("no-store");
            expect(await response.json()).toEqual(systemHealth);
        });

        it("answers 503 with the component statuses when a component is down", async () => {
            // Arrange
            const systemHealth = {
                status: "down",
                checks: { database: "up", email: "down" },
            };
            getSystemHealth.mockResolvedValue(systemHealth);

            // Act
            const response = await GET();

            // Assert
            expect(response.status).toBe(503);
            expect(response.headers.get("Cache-Control")).toBe("no-store");
            expect(await response.json()).toEqual(systemHealth);
        });
    });
});
