import { describe, expect, it } from "vitest";

import { createConcedentSchema } from "../../application/create-concedent/create-concedent.validation";

describe("createConcedentSchema", () => {
    describe("failure", () => {
        it("rejects a concedent type that is not a string", () => {
            // Arrange
            const input = { concedentType: 42 };

            // Act
            const result = createConcedentSchema.safeParse(input);

            // Assert
            expect(result.success).toBe(false);
            expect(
                result.error?.issues.some(
                    (issue) => issue.path[0] === "concedentType",
                ),
            ).toBe(true);
        });
    });
});
