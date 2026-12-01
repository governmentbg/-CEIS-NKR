import { describe, expect, it } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { isAmendmentDecisionReachableFromProcedure } from "../../domain/amendment-decision-reachability";

describe("isAmendmentDecisionReachableFromProcedure", () => {
    describe("success", () => {
        it("returns true for a decision the viewed procedure owns", () => {
            // Arrange
            const procedureId = createUuid();

            // Act
            const isReachable = isAmendmentDecisionReachableFromProcedure({
                decisionOwnerProcedureId: procedureId,
                viewedProcedureId: procedureId,
                viewedProcedureAmendmentOfProcedureId: null,
            });

            // Assert
            expect(isReachable).toBe(true);
        });

        it("returns true when an amendment opens a decision already applied back to its original", () => {
            // Arrange
            const originalProcedureId = createUuid();
            const amendmentProcedureId = createUuid();

            // Act
            const isReachable = isAmendmentDecisionReachableFromProcedure({
                decisionOwnerProcedureId: originalProcedureId,
                viewedProcedureId: amendmentProcedureId,
                viewedProcedureAmendmentOfProcedureId: originalProcedureId,
            });

            // Assert
            expect(isReachable).toBe(true);
        });

        it("returns true for the decision the viewed amendment is still preparing", () => {
            // Arrange
            const originalProcedureId = createUuid();
            const amendmentProcedureId = createUuid();

            // Act
            const isReachable = isAmendmentDecisionReachableFromProcedure({
                decisionOwnerProcedureId: amendmentProcedureId,
                viewedProcedureId: amendmentProcedureId,
                viewedProcedureAmendmentOfProcedureId: originalProcedureId,
            });

            // Assert
            expect(isReachable).toBe(true);
        });

        it("returns false for a decision owned by an unrelated procedure", () => {
            // Arrange
            const unrelatedProcedureId = createUuid();
            const originalProcedureId = createUuid();
            const amendmentProcedureId = createUuid();

            // Act
            const isReachable = isAmendmentDecisionReachableFromProcedure({
                decisionOwnerProcedureId: unrelatedProcedureId,
                viewedProcedureId: amendmentProcedureId,
                viewedProcedureAmendmentOfProcedureId: originalProcedureId,
            });

            // Assert
            expect(isReachable).toBe(false);
        });

        it("returns false when an original opens a decision still held by its amendment", () => {
            // Arrange
            const originalProcedureId = createUuid();
            const amendmentProcedureId = createUuid();

            // Act
            const isReachable = isAmendmentDecisionReachableFromProcedure({
                decisionOwnerProcedureId: amendmentProcedureId,
                viewedProcedureId: originalProcedureId,
                viewedProcedureAmendmentOfProcedureId: null,
            });

            // Assert
            expect(isReachable).toBe(false);
        });
    });
});
