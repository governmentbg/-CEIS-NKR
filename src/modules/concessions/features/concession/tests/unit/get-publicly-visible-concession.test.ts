import { describe, expect, it, vi } from "vitest";

vi.mock("../../infrastructure/concession-read-only-repository", () => ({
    concessionReadOnlyRepository: {
        findPubliclyVisibleById: vi.fn(),
    },
}));

import { getPubliclyVisibleConcession } from "../../application/get-publicly-visible-concession/get-publicly-visible-concession";
import { concessionReadOnlyRepository } from "../../infrastructure/concession-read-only-repository";

const findPubliclyVisibleByIdMock = vi.mocked(
    concessionReadOnlyRepository.findPubliclyVisibleById,
);

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";

describe("getPubliclyVisibleConcession", () => {
    describe("success", () => {
        it("returns the public read model the repository finds for the concession", async () => {
            // Arrange
            const publicConcession = {
                id: concessionId,
                name: "Публична концесия",
            };
            findPubliclyVisibleByIdMock.mockResolvedValue(
                publicConcession as never,
            );

            // Act
            const result = await getPubliclyVisibleConcession(concessionId);

            // Assert
            expect(result).toBe(publicConcession);
            expect(findPubliclyVisibleByIdMock).toHaveBeenCalledWith(
                concessionId,
            );
        });
    });
});
