import { describe, expect, it } from "vitest";

import { contactDetailsItemSchema } from "../../application/concedent-contact-details/contact-details.validation";

describe("contactDetailsItemSchema", () => {
    describe("failure", () => {
        it("rejects a contact-details type that is not a string", () => {
            // Arrange
            const input = { type: 42 };

            // Act
            const result = contactDetailsItemSchema.safeParse(input);

            // Assert
            expect(result.success).toBe(false);
            expect(
                result.error?.issues.some((issue) => issue.path[0] === "type"),
            ).toBe(true);
        });
    });
});
