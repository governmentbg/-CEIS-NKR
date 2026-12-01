import { describe, expect, it } from "vitest";

import {
    ConcessionSubcontractingContractStatus,
    isActiveConcessionSubcontractingContractStatus,
} from "../../domain/concession-subcontracting-contract-status";

describe("isActiveConcessionSubcontractingContractStatus", () => {
    describe("success", () => {
        it("returns true for an active contract", () => {
            // Arrange
            const status = ConcessionSubcontractingContractStatus.Active;

            // Act
            const isActive =
                isActiveConcessionSubcontractingContractStatus(status);

            // Assert
            expect(isActive).toBe(true);
        });

        it("returns true for an active contract pending termination", () => {
            // Arrange
            const status =
                ConcessionSubcontractingContractStatus.ActivePendingTermination;

            // Act
            const isActive =
                isActiveConcessionSubcontractingContractStatus(status);

            // Assert
            expect(isActive).toBe(true);
        });

        it("returns false for a contract that is not in force", () => {
            // Arrange
            const status = ConcessionSubcontractingContractStatus.Fulfilled;

            // Act
            const isActive =
                isActiveConcessionSubcontractingContractStatus(status);

            // Assert
            expect(isActive).toBe(false);
        });
    });
});
