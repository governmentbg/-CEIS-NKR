import { describe, expect, it } from "vitest";

import { formatPersonName } from "../../person-name-formatting";

describe("formatPersonName", () => {
    describe("success", () => {
        it("joins the present name parts with a single space", () => {
            // Arrange
            const firstName = "Marina";
            const lastName = "Petrova";

            // Act
            const result = formatPersonName(firstName, lastName);

            // Assert
            expect(result).toBe(`${firstName} ${lastName}`);
        });

        it("drops missing and blank parts", () => {
            // Arrange
            const firstName = "Marina";
            const lastName = null;
            const blank = "   ";

            // Act
            const result = formatPersonName(firstName, lastName, blank);

            // Assert
            expect(result).toBe(firstName);
        });

        it("trims surrounding whitespace from each part", () => {
            // Arrange
            const firstName = "  Marina  ";
            const lastName = "  Petrova  ";

            // Act
            const result = formatPersonName(firstName, lastName);

            // Assert
            expect(result).toBe("Marina Petrova");
        });

        it("returns an empty string when no part is present", () => {
            // Arrange
            const firstName = null;
            const lastName = undefined;

            // Act
            const result = formatPersonName(firstName, lastName);

            // Assert
            expect(result).toBe("");
        });
    });
});
