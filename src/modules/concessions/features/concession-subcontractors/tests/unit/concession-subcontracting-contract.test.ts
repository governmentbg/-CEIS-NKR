import { describe, expect, it } from "vitest";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    ConcessionSubcontractingContract,
    ConcessionSubcontractingContractTermMaxMonths,
    type CreateConcessionSubcontractingContractInput,
} from "../../domain/concession-subcontracting-contract";
import { ConcessionSubcontractingContractStatus } from "../../domain/concession-subcontracting-contract-status";

const concessionId = "11111111-1111-1111-1111-111111111111";

function buildValidInput(
    overrides: Partial<CreateConcessionSubcontractingContractInput> = {},
): CreateConcessionSubcontractingContractInput {
    return {
        concessionId,
        status: ConcessionSubcontractingContractStatus.Active,
        contractNumber: "СП-1/2026",
        signedDate: new Date("2026-01-01"),
        providedToConcedentDate: new Date("2026-01-05"),
        effectiveDate: new Date("2026-01-10"),
        termInMonths: 24,
        subcontractorName: "Тест ООД",
        subcontractorCountryCode: "BGR",
        subcontractorRegister: null,
        subcontractorRegistrationNumber: null,
        subcontractorNamedInApplication: null,
        activityIds: [],
        ...overrides,
    };
}

describe("ConcessionSubcontractingContract.create", () => {
    describe("success", () => {
        it("creates a contract with every field set", () => {
            const result = ConcessionSubcontractingContract.create(
                buildValidInput(),
            );

            expectSuccessResult(result);
            expect(result.value.contractNumber).toBe("СП-1/2026");
            expect(result.value.status).toBe(
                ConcessionSubcontractingContractStatus.Active,
            );
            expect(result.value.termInMonths).toBe(24);
        });

        it("accepts a term at the maximum number of months", () => {
            // Arrange
            const termInMonths = ConcessionSubcontractingContractTermMaxMonths;
            const input = buildValidInput({ termInMonths });

            // Act
            const result = ConcessionSubcontractingContract.create(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.termInMonths).toBe(termInMonths);
        });

        it("accepts a contract without a subcontractor country code", () => {
            // Arrange
            const input = buildValidInput({ subcontractorCountryCode: null });

            // Act
            const result = ConcessionSubcontractingContract.create(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.subcontractorCountryCode).toBeNull();
        });

        it("allows the three dates to fall on the same day", () => {
            const sameDay = new Date("2026-01-01");

            const result = ConcessionSubcontractingContract.create(
                buildValidInput({
                    signedDate: sameDay,
                    providedToConcedentDate: sameDay,
                    effectiveDate: sameDay,
                }),
            );

            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("rejects a missing contract number", () => {
            const result = ConcessionSubcontractingContract.create(
                buildValidInput({ contractNumber: "" }),
            );

            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["contractNumber"]],
            });
        });

        it("rejects a missing term", () => {
            // Arrange
            const input = buildValidInput({ termInMonths: null });

            // Act
            const result = ConcessionSubcontractingContract.create(input);

            // Assert
            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["termInMonths"]],
            });
        });

        it("rejects a term of zero months", () => {
            // Arrange
            const input = buildValidInput({ termInMonths: 0 });

            // Act
            const result = ConcessionSubcontractingContract.create(input);

            // Assert
            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["termInMonths"]],
            });
        });

        it("rejects a term above the maximum number of months", () => {
            // Arrange
            const input = buildValidInput({
                termInMonths: ConcessionSubcontractingContractTermMaxMonths + 1,
            });

            // Act
            const result = ConcessionSubcontractingContract.create(input);

            // Assert
            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["termInMonths"]],
            });
        });

        it("rejects a fractional number of months", () => {
            // Arrange
            const input = buildValidInput({ termInMonths: 1.5 });

            // Act
            const result = ConcessionSubcontractingContract.create(input);

            // Assert
            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["termInMonths"]],
            });
        });

        it("rejects an invalid status", () => {
            const result = ConcessionSubcontractingContract.create(
                buildValidInput({ status: "NOT_A_STATUS" }),
            );

            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["status"]],
            });
        });

        it("rejects a date provided to the concedent before the signing date", () => {
            const result = ConcessionSubcontractingContract.create(
                buildValidInput({
                    signedDate: new Date("2026-01-10"),
                    providedToConcedentDate: new Date("2026-01-05"),
                }),
            );

            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["providedToConcedentDate"]],
            });
        });

        it("rejects an effective date before the date provided to the concedent", () => {
            const result = ConcessionSubcontractingContract.create(
                buildValidInput({
                    providedToConcedentDate: new Date("2026-01-10"),
                    effectiveDate: new Date("2026-01-05"),
                }),
            );

            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["effectiveDate"]],
            });
        });

        it("rejects an invalid subcontractor country code", () => {
            const result = ConcessionSubcontractingContract.create(
                buildValidInput({ subcontractorCountryCode: "XXX" }),
            );

            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["subcontractorCountryCode"]],
            });
        });

        it("rejects a missing signing date without also reporting the date order", () => {
            // Arrange
            const input = buildValidInput({ signedDate: null });

            // Act
            const result = ConcessionSubcontractingContract.create(input);

            // Assert
            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["signedDate"]],
            });
            expect(result.error.issues).toHaveLength(1);
        });

        it("rejects a signing date that is not a valid date", () => {
            // Arrange
            const input = buildValidInput({
                signedDate: new Date("not a date"),
            });

            // Act
            const result = ConcessionSubcontractingContract.create(input);

            // Assert

            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["signedDate"]],
            });
        });

        it("rejects a blank subcontractor register", () => {
            // Arrange
            const input = buildValidInput({ subcontractorRegister: "   " });

            // Act
            const result = ConcessionSubcontractingContract.create(input);

            // Assert

            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["subcontractorRegister"]],
            });
        });

        it("rejects a blank subcontractor country code", () => {
            // Arrange
            const input = buildValidInput({ subcontractorCountryCode: "   " });

            // Act
            const result = ConcessionSubcontractingContract.create(input);

            // Assert

            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["subcontractorCountryCode"]],
            });
        });

        it("rejects a malformed activity id", () => {
            const result = ConcessionSubcontractingContract.create(
                buildValidInput({ activityIds: ["not-a-uuid"] }),
            );

            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["activityIds", 0]],
            });
        });
    });
});

describe("ConcessionSubcontractingContract.update", () => {
    describe("success", () => {
        it("replaces every mutable field", () => {
            const createResult = ConcessionSubcontractingContract.create(
                buildValidInput(),
            );
            expectSuccessResult(createResult);
            const contract = createResult.value;

            const termInMonths = 36;

            const result = contract.update(
                buildValidInput({
                    contractNumber: "СП-2/2026",
                    status: ConcessionSubcontractingContractStatus.Terminated,
                    termInMonths,
                }),
            );

            expectSuccessResult(result);
            expect(contract.contractNumber).toBe("СП-2/2026");
            expect(contract.termInMonths).toBe(termInMonths);
            expect(contract.status).toBe(
                ConcessionSubcontractingContractStatus.Terminated,
            );
        });
    });

    describe("failure", () => {
        it("leaves the contract unchanged when the date order is invalid", () => {
            const createResult = ConcessionSubcontractingContract.create(
                buildValidInput(),
            );
            expectSuccessResult(createResult);
            const contract = createResult.value;
            const originalContractNumber = contract.contractNumber;

            const result = contract.update(
                buildValidInput({
                    contractNumber: "СП-2/2026",
                    effectiveDate: new Date("2020-01-01"),
                }),
            );

            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["effectiveDate"]],
            });
            expect(contract.contractNumber).toBe(originalContractNumber);
        });
    });
});
