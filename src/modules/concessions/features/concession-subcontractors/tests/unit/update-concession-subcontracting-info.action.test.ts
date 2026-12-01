import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("../../../../concession-authorization-service", () => ({
    concessionAuthorizationService: { canManageConcession: vi.fn() },
}));
vi.mock("../../../concession", () => ({ getConcession: vi.fn() }));
vi.mock(
    "../../application/update-concession-subcontracting-info/update-concession-subcontracting-info",
    () => ({ updateConcessionSubcontractingInfo: vi.fn() }),
);

import { expectFailureResult } from "@/tests/default-assertions";
import { getConcession } from "../../../concession";
import { updateConcessionSubcontractingInfo } from "../../application/update-concession-subcontracting-info/update-concession-subcontracting-info";
import { updateConcessionSubcontractingInfoAction } from "../../application/update-concession-subcontracting-info/update-concession-subcontracting-info.action";

const getConcessionMock = vi.mocked(getConcession);
const updateInfoMock = vi.mocked(updateConcessionSubcontractingInfo);

describe("updateConcessionSubcontractingInfoAction", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("failure", () => {
        it("rejects input that fails validation before loading the concession", async () => {
            // Arrange
            const invalidInput = {} as never;

            // Act
            const result =
                await updateConcessionSubcontractingInfoAction(invalidInput);

            // Assert
            expectFailureResult(result);
            expect(getConcessionMock).not.toHaveBeenCalled();
            expect(updateInfoMock).not.toHaveBeenCalled();
        });
    });
});
