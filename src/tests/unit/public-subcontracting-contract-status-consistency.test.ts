import { describe, expect, it } from "vitest";
import { ConcessionSubcontractingContractStatus } from "../../modules/concessions/features/concession-subcontractors/domain/concession-subcontracting-contract-status";
import { PublicConcessionSubcontractingContractStatus } from "../../modules/public-concessions/features/concession-detail/domain/public-concession-detail-query";

// The public concession page declares its own copy of the subcontracting
// contract statuses, because the modules may not import each other. Should a
// status be added to the concessions module alone, the public page would have
// no label for a contract carrying it.

describe("PublicConcessionSubcontractingContractStatus", () => {
    describe("success", () => {
        it("declares exactly the statuses the concessions module stores", () => {
            // Arrange
            const storedByConcessionsModule = Object.values(
                ConcessionSubcontractingContractStatus,
            );

            // Act
            const declaredByPublicPage = Object.values(
                PublicConcessionSubcontractingContractStatus,
            );

            // Assert
            expect(declaredByPublicPage.toSorted()).toEqual(
                storedByConcessionsModule.toSorted(),
            );
        });
    });
});
