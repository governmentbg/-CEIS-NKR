import { describe, expect, it } from "vitest";

import { diffBusinessActivities } from "../../logic/business-activities-diff";

describe("diffBusinessActivities", () => {
    describe("success", () => {
        it("reports an activity present only in the amendment as added", () => {
            // Arrange
            const original = [{ key: "a", description: "Retail" }];
            const amendment = [
                { key: "a", description: "Retail" },
                { key: "b", description: "Storage" },
            ];

            // Act
            const result = diffBusinessActivities(original, amendment);

            // Assert
            expect(result.added).toEqual([
                { key: "b", description: "Storage" },
            ]);
            expect(result.removed).toEqual([]);
            expect(result.changed).toEqual([]);
        });

        it("reports an activity present only in the original as removed", () => {
            // Arrange
            const original = [
                { key: "a", description: "Retail" },
                { key: "b", description: "Storage" },
            ];
            const amendment = [{ key: "a", description: "Retail" }];

            // Act
            const result = diffBusinessActivities(original, amendment);

            // Assert
            expect(result.removed).toEqual([
                { key: "b", description: "Storage" },
            ]);
            expect(result.added).toEqual([]);
            expect(result.changed).toEqual([]);
        });

        it("reports a description change for an activity present on both sides under the same key", () => {
            // Arrange
            const original = [{ key: "a", description: "Retail" }];
            const amendment = [{ key: "a", description: "Wholesale" }];

            // Act
            const result = diffBusinessActivities(original, amendment);

            // Assert
            expect(result.changed).toEqual([
                {
                    key: "a",
                    oldDescription: "Retail",
                    newDescription: "Wholesale",
                },
            ]);
            expect(result.added).toEqual([]);
            expect(result.removed).toEqual([]);
        });

        it("reports nothing for two identical activity lists", () => {
            // Arrange
            const activities = [{ key: "a", description: "Retail" }];

            // Act
            const result = diffBusinessActivities(activities, activities);

            // Assert
            expect(result).toEqual({ added: [], removed: [], changed: [] });
        });
    });
});
