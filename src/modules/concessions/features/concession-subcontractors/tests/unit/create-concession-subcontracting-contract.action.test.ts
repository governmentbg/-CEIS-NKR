import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("../../../../concession-authorization-service", () => ({
    concessionAuthorizationService: { canManageConcession: vi.fn() },
}));
vi.mock("../../../concession", () => ({ getConcession: vi.fn() }));
vi.mock(
    "../../application/create-concession-subcontracting-contract/create-concession-subcontracting-contract",
    () => ({ createConcessionSubcontractingContract: vi.fn() }),
);

import { str } from "@/building-blocks/application/localization";
import { expectFailureResult } from "@/tests/default-assertions";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { getConcession } from "../../../concession";
import { createConcessionSubcontractingContract } from "../../application/create-concession-subcontracting-contract/create-concession-subcontracting-contract";
import { createConcessionSubcontractingContractAction } from "../../application/create-concession-subcontracting-contract/create-concession-subcontracting-contract.action";
import { ConcessionSubcontractingContractStatus } from "../../domain/concession-subcontracting-contract-status";

const validInput = {
    concessionId: "11111111-1111-7111-8111-111111111111",
    status: ConcessionSubcontractingContractStatus.Active,
    contractNumber: "C-1",
    signedDate: null,
    providedToConcedentDate: null,
    effectiveDate: null,
    termInMonths: 24,
    subcontractorName: "Subcontractor",
    subcontractorCountryCode: null,
    subcontractorRegister: null,
    subcontractorRegistrationNumber: null,
    subcontractorNamedInApplication: null,
    activityIds: [],
};

const getConcessionMock = vi.mocked(getConcession);
const canManageConcessionMock = vi.mocked(
    concessionAuthorizationService.canManageConcession,
);
const createContractMock = vi.mocked(createConcessionSubcontractingContract);

describe("createConcessionSubcontractingContractAction", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("failure", () => {
        it("rejects input that fails validation before loading the concession", async () => {
            // Arrange
            const invalidInput = {} as never;

            // Act
            const result =
                await createConcessionSubcontractingContractAction(
                    invalidInput,
                );

            // Assert
            expectFailureResult(result);
            expect(getConcessionMock).not.toHaveBeenCalled();
            expect(canManageConcessionMock).not.toHaveBeenCalled();
            expect(createContractMock).not.toHaveBeenCalled();
        });

        it("rejects a fractional term in months with a localized keyword", async () => {
            // Arrange
            const termInMonths = 1.5;

            // Act
            const result = await createConcessionSubcontractingContractAction({
                ...validInput,
                termInMonths,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.issues).toContainEqual({
                path: ["termInMonths"],
                messageKeyword: str.core.validation.invalidNumber,
            });
            expect(createContractMock).not.toHaveBeenCalled();
        });
    });
});
