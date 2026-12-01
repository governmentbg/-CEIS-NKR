import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../database", () => ({
    getDatabaseClient: vi.fn(),
}));

import { getDatabaseClient } from "../../../database";
import { publicationNumberSequenceRepository } from "../../publication-number-sequence-repository";

const getDatabaseClientMock = vi.mocked(getDatabaseClient);
const queryRawMock = vi.fn();
const sequenceName = "bulgarian-notice-2026";

beforeEach(() => {
    vi.clearAllMocks();
    getDatabaseClientMock.mockReturnValue({
        $queryRaw: queryRawMock,
    } as unknown as ReturnType<typeof getDatabaseClient>);
});

describe("publicationNumberSequenceRepository.nextValue", () => {
    describe("success", () => {
        it("returns the value the upsert allocated for the named counter", async () => {
            // Arrange
            queryRawMock.mockResolvedValue([{ value: 42 }]);

            // Act
            const value =
                await publicationNumberSequenceRepository.nextValue(
                    sequenceName,
                );

            // Assert
            expect(value).toBe(42);
            expect(queryRawMock).toHaveBeenCalledTimes(1);
            expect(queryRawMock.mock.calls[0]?.slice(1)).toEqual([
                sequenceName,
            ]);
        });
    });

    describe("failure", () => {
        it("throws when the upsert returns no row for the counter", async () => {
            // Arrange
            queryRawMock.mockResolvedValue([]);

            // Act
            const run =
                publicationNumberSequenceRepository.nextValue(sequenceName);

            // Assert
            await expect(run).rejects.toThrow(
                `Failed to allocate the next value for sequence "${sequenceName}".`,
            );
        });
    });
});
