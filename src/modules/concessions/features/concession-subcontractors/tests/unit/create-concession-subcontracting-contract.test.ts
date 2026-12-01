import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
    "../../application/validate-concession-subcontracting-contract-references",
    () => ({ validateConcessionSubcontractingContractReferences: vi.fn() }),
);
vi.mock(
    "../../infrastructure/concession-subcontracting-contract-repository",
    () => ({
        concessionSubcontractingContractRepository: { create: vi.fn() },
    }),
);
vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind } from "@/building-blocks/domain/result";
import { createConcessionSubcontractingContract } from "../../application/create-concession-subcontracting-contract/create-concession-subcontracting-contract";
import { validateConcessionSubcontractingContractReferences } from "../../application/validate-concession-subcontracting-contract-references";
import { concessionSubcontractingContractRepository } from "../../infrastructure/concession-subcontracting-contract-repository";

const validateReferencesMock = vi.mocked(
    validateConcessionSubcontractingContractReferences,
);
const createContractMock = vi.mocked(
    concessionSubcontractingContractRepository.create,
);

const input = {
    concessionId: "11111111-1111-7111-8111-111111111111",
    activityIds: [],
} as never;

const awaitingEnrichmentFailure = failure({
    kind: failureKind.state,
    messageKeyword: str.common.migratedRecord.errors.awaitingEnrichment,
});

describe("createConcessionSubcontractingContract", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("failure", () => {
        it("refuses a migrated concession awaiting enrichment without creating the contract", async () => {
            // Arrange
            const concession = {
                ensureNotAwaitingEnrichment: () => awaitingEnrichmentFailure,
            } as never;

            // Act
            const result = await createConcessionSubcontractingContract(
                concession,
                input,
            );

            // Assert
            expect(result).toEqual(awaitingEnrichmentFailure);
            expect(validateReferencesMock).not.toHaveBeenCalled();
            expect(createContractMock).not.toHaveBeenCalled();
        });
    });
});
