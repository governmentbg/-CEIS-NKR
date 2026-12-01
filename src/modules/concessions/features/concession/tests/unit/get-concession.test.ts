import { describe, expect, it, vi } from "vitest";

vi.mock("../../infrastructure/concession-repository", () => ({
    concessionRepository: {
        findById: vi.fn(),
    },
}));

import { getConcession } from "../../application/get-concession/get-concession";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionRepository } from "../../infrastructure/concession-repository";

const findByIdMock = vi.mocked(concessionRepository.findById);

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";

describe("getConcession", () => {
    describe("success", () => {
        it("returns the concession the repository finds", async () => {
            // Arrange
            const concession = {
                id: concessionId,
                status: ConcessionStatus.Draft,
            };
            findByIdMock.mockResolvedValue(concession as never);

            // Act
            const result = await getConcession(concessionId);

            // Assert
            expect(result).toBe(concession);
            expect(findByIdMock).toHaveBeenCalledWith(concessionId);
        });

        it("returns null for a soft-deleted concession as if it did not exist", async () => {
            // Arrange
            const concession = {
                id: concessionId,
                status: ConcessionStatus.Deleted,
            };
            findByIdMock.mockResolvedValue(concession as never);

            // Act
            const result = await getConcession(concessionId);

            // Assert
            expect(result).toBeNull();
            expect(findByIdMock).toHaveBeenCalledWith(concessionId);
        });

        it("returns null when the repository finds no concession", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(null);

            // Act
            const result = await getConcession(concessionId);

            // Assert
            expect(result).toBeNull();
        });
    });
});
