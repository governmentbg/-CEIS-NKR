import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
    "../../application/validate-concession-subcontracting-contract-references",
    () => ({ validateConcessionSubcontractingContractReferences: vi.fn() }),
);
vi.mock(
    "../../infrastructure/concession-subcontracting-contract-repository",
    () => ({
        concessionSubcontractingContractRepository: {
            findById: vi.fn(),
            update: vi.fn(),
        },
    }),
);
vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { updateConcessionSubcontractingContract } from "../../application/update-concession-subcontracting-contract/update-concession-subcontracting-contract";
import { validateConcessionSubcontractingContractReferences } from "../../application/validate-concession-subcontracting-contract-references";
import { concessionSubcontractingContractRepository } from "../../infrastructure/concession-subcontracting-contract-repository";

const validateReferencesMock = vi.mocked(
    validateConcessionSubcontractingContractReferences,
);
const findContractMock = vi.mocked(
    concessionSubcontractingContractRepository.findById,
);
const updateContractMock = vi.mocked(
    concessionSubcontractingContractRepository.update,
);

const concessionId = "11111111-1111-7111-8111-111111111111";
const otherConcessionId = "33333333-3333-7333-8333-333333333333";
const contractId = "22222222-2222-7222-8222-222222222222";
const activityId = "44444444-4444-7444-8444-444444444444";

const input = {
    concessionId,
    contractId,
    activityIds: [activityId],
} as never;

const enrichedConcession = {
    ensureNotAwaitingEnrichment: () => success(),
} as never;

const awaitingEnrichmentFailure = failure({
    kind: failureKind.state,
    messageKeyword: str.common.migratedRecord.errors.awaitingEnrichment,
});

const concessionAwaitingEnrichment = {
    ensureNotAwaitingEnrichment: () => awaitingEnrichmentFailure,
} as never;

describe("updateConcessionSubcontractingContract", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        validateReferencesMock.mockResolvedValue({ isSuccess: true } as never);
    });

    describe("failure", () => {
        it("refuses a migrated concession awaiting enrichment without touching its subcontracting", async () => {
            // Act
            const result = await updateConcessionSubcontractingContract(
                concessionAwaitingEnrichment,
                input,
            );

            // Assert
            expect(result).toEqual(awaitingEnrichmentFailure);
            expect(validateReferencesMock).not.toHaveBeenCalled();
            expect(updateContractMock).not.toHaveBeenCalled();
        });

        it("returns the reference validation failure without loading the contract", async () => {
            // Arrange
            const referenceFailure = failure({
                kind: failureKind.validation,
                messageKeyword:
                    str.concessions.errors
                        .subcontractingContractActivityReferenceInvalid,
            });
            validateReferencesMock.mockResolvedValue(referenceFailure);

            // Act
            const result = await updateConcessionSubcontractingContract(
                enrichedConcession,
                input,
            );

            // Assert
            expect(result).toEqual(referenceFailure);
            expect(findContractMock).not.toHaveBeenCalled();
            expect(updateContractMock).not.toHaveBeenCalled();
        });

        it("reports a not-found failure for a contract that belongs to another concession", async () => {
            // Arrange
            findContractMock.mockResolvedValue({
                id: contractId,
                concessionId: otherConcessionId,
            } as never);

            // Act
            const result = await updateConcessionSubcontractingContract(
                enrichedConcession,
                input,
            );

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.subcontractingContractNotFound,
            );
            expect(updateContractMock).not.toHaveBeenCalled();
        });

        it("returns the entity's update failure without persisting the contract", async () => {
            // Arrange
            const updateFailure = failure({
                kind: failureKind.state,
                messageKeyword: str.concessions.errors.notFound,
            });
            const contract = {
                id: contractId,
                concessionId,
                update: vi.fn(() => updateFailure),
            };
            findContractMock.mockResolvedValue(contract as never);

            // Act
            const result = await updateConcessionSubcontractingContract(
                enrichedConcession,
                input,
            );

            // Assert
            expect(result).toEqual(updateFailure);
            expect(contract.update).toHaveBeenCalledWith(input);
            expect(updateContractMock).not.toHaveBeenCalled();
        });
    });
});
