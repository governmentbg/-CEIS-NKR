import { describe, expect, it } from "vitest";

import { toTedPublicationNumber } from "../../domain/ted-publication-number";

describe("toTedPublicationNumber", () => {
    describe("success", () => {
        it("converts an OJ S citation to its publication number", () => {
            // Arrange
            const ojsCitation = "2021/S 076-195705";

            // Act
            const publicationNumber = toTedPublicationNumber(ojsCitation);

            // Assert
            expect(publicationNumber).toBe("195705-2021");
        });

        it("keeps the leading zeros of the notice number", () => {
            // Arrange
            const ojsCitation = "2019/S 004-005705";

            // Act
            const publicationNumber = toTedPublicationNumber(ojsCitation);

            // Assert
            expect(publicationNumber).toBe("005705-2019");
        });

        it("keeps a value that is already a publication number", () => {
            // Arrange
            const tedPublicationNumber = "195705-2021";

            // Act
            const publicationNumber =
                toTedPublicationNumber(tedPublicationNumber);

            // Assert
            expect(publicationNumber).toBe(tedPublicationNumber);
        });

        it("ignores surrounding whitespace", () => {
            // Arrange
            const ojsCitation = "  2021/S 076-195705 ";

            // Act
            const publicationNumber = toTedPublicationNumber(ojsCitation);

            // Assert
            expect(publicationNumber).toBe("195705-2021");
        });

        it.each([
            null,
            "",
            "eNotices 2025-123456",
            "2021/S 076",
            "1821/S 076-195705",
            "195705/2021",
        ])("returns null for %j", (value) => {
            // Act
            const publicationNumber = toTedPublicationNumber(value);

            // Assert
            expect(publicationNumber).toBeNull();
        });
    });
});
