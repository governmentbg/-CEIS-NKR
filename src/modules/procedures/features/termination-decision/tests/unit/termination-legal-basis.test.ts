import { describe, expect, it } from "vitest";

import { TerminationDecisionType } from "../../domain/termination-decision-type";
import {
    getAvailableTerminationLegalBases,
    isTerminationLegalBasisAvailable,
    isValidTerminationLegalBasis,
    TerminationLegalBasis,
    type TerminationLegalBasisAvailabilityContext,
} from "../../domain/termination-legal-basis";

function buildContext(
    overrides: Partial<TerminationLegalBasisAvailabilityContext> = {},
): TerminationLegalBasisAvailabilityContext {
    return {
        terminationDecisionType: TerminationDecisionType.TerminateOnly,
        isProcedureAboveEuropeanThreshold: false,
        isOpenProcedure: true,
        ...overrides,
    };
}

describe("isTerminationLegalBasisAvailable", () => {
    describe("success", () => {
        it("returns true for the always-available bases regardless of decision type", () => {
            // Arrange
            const context = buildContext({
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndRepeatProcedure,
            });

            // Act
            const alwaysAvailable = [
                TerminationLegalBasis.Art117_1_1,
                TerminationLegalBasis.Art117_1_2_Art102_1_3,
                TerminationLegalBasis.Art117_1_5,
            ].map((basis) => isTerminationLegalBasisAvailable(basis, context));

            // Assert
            expect(alwaysAvailable).toEqual([true, true, true]);
        });

        it("returns false for the bases withdrawn from a repeat procedure", () => {
            // Arrange
            const context = buildContext({
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndRepeatProcedure,
            });

            // Act
            const withdrawn = [
                TerminationLegalBasis.Art117_1_3,
                TerminationLegalBasis.Art117_1_4,
                TerminationLegalBasis.Art117_1_6,
                TerminationLegalBasis.Art117_1_7_Art115a_1_2_1,
                TerminationLegalBasis.Art117_2_Sentence1_Art29_3,
            ].map((basis) => isTerminationLegalBasisAvailable(basis, context));

            // Assert
            expect(withdrawn).toEqual([false, false, false, false, false]);
        });

        it("returns true for art. 117(1)(7) only on an open procedure", () => {
            // Arrange
            const basis = TerminationLegalBasis.Art117_1_7_Art115a_1_2_1;

            // Act
            const onOpen = isTerminationLegalBasisAvailable(
                basis,
                buildContext({ isOpenProcedure: true }),
            );
            const onOther = isTerminationLegalBasisAvailable(
                basis,
                buildContext({ isOpenProcedure: false }),
            );

            // Assert
            expect(onOpen).toBe(true);
            expect(onOther).toBe(false);
        });

        it("returns true for art. 117(2) sentence 1 only below the european threshold", () => {
            // Arrange
            const basis = TerminationLegalBasis.Art117_2_Sentence1_Art29_3;

            // Act
            const below = isTerminationLegalBasisAvailable(
                basis,
                buildContext({ isProcedureAboveEuropeanThreshold: false }),
            );
            const above = isTerminationLegalBasisAvailable(
                basis,
                buildContext({ isProcedureAboveEuropeanThreshold: true }),
            );

            // Assert
            expect(below).toBe(true);
            expect(above).toBe(false);
        });

        it("returns true for art. 117(2) sentence 2 only above the european threshold", () => {
            // Arrange
            const basis = TerminationLegalBasis.Art117_2_Sentence2;

            // Act
            const above = isTerminationLegalBasisAvailable(
                basis,
                buildContext({ isProcedureAboveEuropeanThreshold: true }),
            );
            const below = isTerminationLegalBasisAvailable(
                basis,
                buildContext({ isProcedureAboveEuropeanThreshold: false }),
            );

            // Assert
            expect(above).toBe(true);
            expect(below).toBe(false);
        });
    });
});

describe("getAvailableTerminationLegalBases", () => {
    describe("success", () => {
        it("returns the three bases left for a below-threshold repeat procedure", () => {
            // Arrange
            const context = buildContext({
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndRepeatProcedure,
                isProcedureAboveEuropeanThreshold: false,
            });

            // Act
            const available = getAvailableTerminationLegalBases(context);

            // Assert
            expect(available).toEqual([
                TerminationLegalBasis.Art117_1_1,
                TerminationLegalBasis.Art117_1_2_Art102_1_3,
                TerminationLegalBasis.Art117_1_5,
            ]);
        });

        it("returns every basis except the below-threshold one for an above-threshold open procedure", () => {
            // Arrange
            const context = buildContext({
                terminationDecisionType: TerminationDecisionType.TerminateOnly,
                isProcedureAboveEuropeanThreshold: true,
                isOpenProcedure: true,
            });

            // Act
            const available = getAvailableTerminationLegalBases(context);

            // Assert
            expect(available).not.toContain(
                TerminationLegalBasis.Art117_2_Sentence1_Art29_3,
            );
            expect(available).toContain(
                TerminationLegalBasis.Art117_2_Sentence2,
            );
            expect(available).toHaveLength(8);
        });
    });
});

describe("isValidTerminationLegalBasis", () => {
    describe("success", () => {
        it("returns true for a known basis and false for an unknown one", () => {
            // Arrange
            const known = TerminationLegalBasis.Art117_1_1;
            const unknown = "ART999";

            // Act
            const knownResult = isValidTerminationLegalBasis(known);
            const unknownResult = isValidTerminationLegalBasis(unknown);

            // Assert
            expect(knownResult).toBe(true);
            expect(unknownResult).toBe(false);
        });
    });
});
