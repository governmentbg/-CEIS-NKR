import { describe, expect, it } from "vitest";

import { formatMintedPublicationNumber } from "../../minted-publication-number";

describe("formatMintedPublicationNumber", () => {
    describe("success", () => {
        it("pads a short sequence value to six digits behind the F- marker", () => {
            // Arrange
            const sequence = 123;

            // Act
            const publicationNumber = formatMintedPublicationNumber(sequence);

            // Assert
            expect(publicationNumber).toBe("F-000123");
        });

        it("widens past six digits rather than truncating a sequence that exceeds it", () => {
            // Arrange
            const sequence = 1_234_567;

            // Act
            const publicationNumber = formatMintedPublicationNumber(sequence);

            // Assert
            expect(publicationNumber).toBe("F-1234567");
        });
    });
});
