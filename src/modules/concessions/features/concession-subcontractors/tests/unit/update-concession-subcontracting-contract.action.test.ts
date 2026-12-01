import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("../../../../concession-authorization-service", () => ({
    concessionAuthorizationService: { canManageConcession: vi.fn() },
}));
vi.mock("../../../concession", () => ({ getConcession: vi.fn() }));
vi.mock(
    "../../application/update-concession-subcontracting-contract/update-concession-subcontracting-contract",
    () => ({ updateConcessionSubcontractingContract: vi.fn() }),
);

import { revalidatePath } from "next/cache";
import { str } from "@/building-blocks/application/localization";
import { failure, failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { getConcession } from "../../../concession";
import { updateConcessionSubcontractingContract } from "../../application/update-concession-subcontracting-contract/update-concession-subcontracting-contract";
import { updateConcessionSubcontractingContractAction } from "../../application/update-concession-subcontracting-contract/update-concession-subcontracting-contract.action";
import { ConcessionSubcontractingContractStatus } from "../../domain/concession-subcontracting-contract-status";

const revalidatePathMock = vi.mocked(revalidatePath);
const getConcessionMock = vi.mocked(getConcession);
const canManageConcessionMock = vi.mocked(
    concessionAuthorizationService.canManageConcession,
);
const updateContractMock = vi.mocked(updateConcessionSubcontractingContract);

const concessionId = "11111111-1111-7111-8111-111111111111";
const contractId = "22222222-2222-7222-8222-222222222222";

const validInput = {
    concessionId,
    contractId,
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

describe("updateConcessionSubcontractingContractAction", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("failure", () => {
        it("rejects input that fails validation before loading the concession", async () => {
            // Arrange
            const invalidInput = {} as never;

            // Act
            const result =
                await updateConcessionSubcontractingContractAction(
                    invalidInput,
                );

            // Assert
            expectFailureResult(result);
            expect(getConcessionMock).not.toHaveBeenCalled();
            expect(updateContractMock).not.toHaveBeenCalled();
        });

        it("rejects a fractional term in months with a localized keyword", async () => {
            // Arrange
            const termInMonths = 1.5;

            // Act
            const result = await updateConcessionSubcontractingContractAction({
                ...validInput,
                termInMonths,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.issues).toContainEqual({
                path: ["termInMonths"],
                messageKeyword: str.core.validation.invalidNumber,
            });
            expect(updateContractMock).not.toHaveBeenCalled();
        });

        it("reports the concession as not found when it is an amendment", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue({
                id: concessionId,
                isAmendment: true,
            } as never);

            // Act
            const result =
                await updateConcessionSubcontractingContractAction(validInput);

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notFound,
            );
            expect(canManageConcessionMock).not.toHaveBeenCalled();
            expect(updateContractMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating the subcontracting page", async () => {
            // Arrange
            const concession = { id: concessionId, isAmendment: false };
            getConcessionMock.mockResolvedValue(concession as never);
            const useCaseFailure = failure({
                kind: failureKind.state,
                messageKeyword: str.concessions.errors.notFound,
            });
            updateContractMock.mockResolvedValue(useCaseFailure);

            // Act
            const result =
                await updateConcessionSubcontractingContractAction(validInput);

            // Assert
            expect(result).toEqual(useCaseFailure);
            expect(canManageConcessionMock).toHaveBeenCalledWith(concession);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
