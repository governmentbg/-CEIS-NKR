import { describe, expect, it } from "vitest";

import { ConcessionaireSelectionDecisionKind } from "../../domain/concessionaire-selection-decision-kind";
import { selectEffectiveConcessionaireSelectionDecision } from "../../domain/effective-concessionaire-selection-decision";

type Decision = {
    readonly id: string;
    readonly kind: ConcessionaireSelectionDecisionKind;
    readonly isSigned: boolean;
};

function firstRanked(isSigned: boolean): Decision {
    return {
        id: "selection-decision-first",
        kind: ConcessionaireSelectionDecisionKind.FirstRanked,
        isSigned,
    };
}

function secondRanked(isSigned: boolean): Decision {
    return {
        id: "selection-decision-second",
        kind: ConcessionaireSelectionDecisionKind.SecondRanked,
        isSigned,
    };
}

describe("selectEffectiveConcessionaireSelectionDecision", () => {
    describe("success", () => {
        it("returns null for a procedure with no selection decision", () => {
            // Arrange
            const decisions: Decision[] = [];

            // Act
            const effective =
                selectEffectiveConcessionaireSelectionDecision(decisions);

            // Assert
            expect(effective).toBeNull();
        });

        it("returns the first-ranked decision while it is the only one", () => {
            // Arrange
            const unsignedFirstRanked = firstRanked(false);
            const decisions = [unsignedFirstRanked];

            // Act
            const effective =
                selectEffectiveConcessionaireSelectionDecision(decisions);

            // Assert
            expect(effective).toBe(unsignedFirstRanked);
        });

        it("returns the second-place decision once it is signed", () => {
            // Arrange
            const signedSecondRanked = secondRanked(true);
            const decisions = [firstRanked(true), signedSecondRanked];

            // Act
            const effective =
                selectEffectiveConcessionaireSelectionDecision(decisions);

            // Assert
            expect(effective).toBe(signedSecondRanked);
        });

        it("keeps the signed award while a second-place decision is still being prepared", () => {
            // Arrange
            const signedFirstRanked = firstRanked(true);
            const decisions = [signedFirstRanked, secondRanked(false)];

            // Act
            const effective =
                selectEffectiveConcessionaireSelectionDecision(decisions);

            // Assert
            expect(effective).toBe(signedFirstRanked);
        });

        it("returns the signed second-place decision regardless of the order it is given in", () => {
            // Arrange
            const signedSecondRanked = secondRanked(true);
            const decisions = [signedSecondRanked, firstRanked(true)];

            // Act
            const effective =
                selectEffectiveConcessionaireSelectionDecision(decisions);

            // Assert
            expect(effective).toBe(signedSecondRanked);
        });
    });
});
