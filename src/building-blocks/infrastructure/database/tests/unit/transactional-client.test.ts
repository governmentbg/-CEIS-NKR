import { describe, expect, it, vi } from "vitest";

vi.mock("../../unit-of-work", () => ({
    getDatabaseClient: vi.fn(),
}));

import { transactionalPrisma } from "../../transactional-client";
import { getDatabaseClient } from "../../unit-of-work";

const getDatabaseClientMock = vi.mocked(getDatabaseClient);

describe("transactionalPrisma", () => {
    describe("success", () => {
        it("binds function properties to the client resolved at access time", () => {
            // Arrange
            const client = {
                label: "resolved-client",
                findUnique: vi.fn(function (this: unknown) {
                    return this;
                }),
            };
            getDatabaseClientMock.mockReturnValue(client as never);
            const proxy = transactionalPrisma as unknown as typeof client;

            // Act
            const boundThis = proxy.findUnique();

            // Assert
            expect(boundThis).toBe(client);
        });

        it("returns non-function properties of the client resolved at access time", () => {
            // Arrange
            const client = { label: "resolved-client" };
            getDatabaseClientMock.mockReturnValue(client as never);
            const proxy = transactionalPrisma as unknown as typeof client;

            // Act
            const label = proxy.label;

            // Assert
            expect(label).toBe("resolved-client");
        });
    });
});
