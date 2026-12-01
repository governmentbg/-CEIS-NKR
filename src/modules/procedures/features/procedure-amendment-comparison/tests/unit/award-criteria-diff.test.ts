import { describe, expect, it } from "vitest";

import { diffAwardCriteria } from "../../logic/award-criteria-diff";

describe("diffAwardCriteria", () => {
    describe("success", () => {
        it("reports a criterion present only in the amendment as added", () => {
            // Arrange
            const original = [{ criterionName: "Price", relativeWeight: 60 }];
            const amendment = [
                { criterionName: "Price", relativeWeight: 60 },
                { criterionName: "Quality", relativeWeight: 40 },
            ];

            // Act
            const result = diffAwardCriteria(original, amendment, "bg");

            // Assert
            expect(result.added).toEqual([
                { criterionName: "Quality", relativeWeight: "40" },
            ]);
            expect(result.removed).toEqual([]);
            expect(result.weightChanged).toEqual([]);
        });

        it("reports a criterion present only in the original as removed", () => {
            // Arrange
            const original = [
                { criterionName: "Price", relativeWeight: 60 },
                { criterionName: "Quality", relativeWeight: 40 },
            ];
            const amendment = [{ criterionName: "Price", relativeWeight: 60 }];

            // Act
            const result = diffAwardCriteria(original, amendment, "bg");

            // Assert
            expect(result.removed).toEqual([
                { criterionName: "Quality", relativeWeight: "40" },
            ]);
            expect(result.added).toEqual([]);
            expect(result.weightChanged).toEqual([]);
        });

        it("reports a weight change for a criterion present on both sides with a different weight", () => {
            // Arrange
            const original = [{ criterionName: "Price", relativeWeight: 60 }];
            const amendment = [{ criterionName: "Price", relativeWeight: 70 }];

            // Act
            const result = diffAwardCriteria(original, amendment, "bg");

            // Assert
            expect(result.weightChanged).toEqual([
                { criterionName: "Price", oldWeight: "60", newWeight: "70" },
            ]);
            expect(result.added).toEqual([]);
            expect(result.removed).toEqual([]);
        });

        it("reports nothing for two identical criteria sets", () => {
            // Arrange
            const criteria = [{ criterionName: "Price", relativeWeight: 100 }];

            // Act
            const result = diffAwardCriteria(criteria, criteria, "bg");

            // Assert
            expect(result).toEqual({
                added: [],
                removed: [],
                weightChanged: [],
            });
        });

        it("treats a null side as an empty set", () => {
            // Arrange
            const amendment = [{ criterionName: "Price", relativeWeight: 100 }];

            // Act
            const result = diffAwardCriteria(null, amendment, "bg");

            // Assert
            expect(result.added).toEqual([
                { criterionName: "Price", relativeWeight: "100" },
            ]);
            expect(result.removed).toEqual([]);
        });
    });
});
