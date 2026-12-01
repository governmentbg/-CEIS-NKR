import { describe, expect, it, vi } from "vitest";

vi.mock(
    "../../infrastructure/concession-subcontracting-read-only-repository",
    () => ({
        concessionSubcontractingReadOnlyRepository: {
            findViewByConcessionId: vi.fn(),
        },
    }),
);

import { getConcessionSubcontracting } from "../../application/get-concession-subcontracting/get-concession-subcontracting";
import { concessionSubcontractingReadOnlyRepository } from "../../infrastructure/concession-subcontracting-read-only-repository";

const findViewMock = vi.mocked(
    concessionSubcontractingReadOnlyRepository.findViewByConcessionId,
);

describe("getConcessionSubcontracting", () => {
    describe("success", () => {
        it("returns the subcontracting view of the given concession", async () => {
            // Arrange
            const concessionId = "11111111-1111-7111-8111-111111111111";
            const view = { activities: [], contracts: [] } as never;
            findViewMock.mockResolvedValue(view);

            // Act
            const result = await getConcessionSubcontracting(concessionId);

            // Assert
            expect(result).toBe(view);
            expect(findViewMock).toHaveBeenCalledWith(concessionId);
        });
    });
});
