import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../concession-authorization-service", () => ({
    concessionAuthorizationService: { canManageConcession: vi.fn() },
}));
vi.mock("../../../concession", () => ({ getConcession: vi.fn() }));
vi.mock(
    "../../application/get-concession-subcontracting-list-usage/get-concession-subcontracting-list-usage",
    () => ({ getConcessionSubcontractingListUsage: vi.fn() }),
);

import { expectFailureResult } from "@/tests/default-assertions";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { getConcession } from "../../../concession";
import { getConcessionSubcontractingListUsage } from "../../application/get-concession-subcontracting-list-usage/get-concession-subcontracting-list-usage";
import { getConcessionSubcontractingListUsageAction } from "../../application/get-concession-subcontracting-list-usage/get-concession-subcontracting-list-usage.action";

const getConcessionMock = vi.mocked(getConcession);
const canManageConcessionMock = vi.mocked(
    concessionAuthorizationService.canManageConcession,
);
const getListUsageMock = vi.mocked(getConcessionSubcontractingListUsage);

describe("getConcessionSubcontractingListUsageAction", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("failure", () => {
        it("rejects input that fails validation before loading the concession", async () => {
            // Arrange
            const invalidInput = {} as never;

            // Act
            const result =
                await getConcessionSubcontractingListUsageAction(invalidInput);

            // Assert
            expectFailureResult(result);
            expect(getConcessionMock).not.toHaveBeenCalled();
            expect(canManageConcessionMock).not.toHaveBeenCalled();
            expect(getListUsageMock).not.toHaveBeenCalled();
        });
    });
});
