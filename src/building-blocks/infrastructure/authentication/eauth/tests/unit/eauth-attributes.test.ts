import { describe, expect, it } from "vitest";

import {
    parseEauthPersonName,
    parseEauthUniqueIdentificationNumber,
} from "../../eauth-attributes";

describe("parseEauthUniqueIdentificationNumber", () => {
    describe("success", () => {
        it("returns the identification number of a PNOBG identifier", () => {
            // Arrange
            const uniqueIdentificationNumber = "1010101010";

            // Act
            const result = parseEauthUniqueIdentificationNumber(
                `PNOBG-${uniqueIdentificationNumber}`,
            );

            // Assert
            expect(result).toBe(uniqueIdentificationNumber);
        });

        it("returns null for a passport identifier", () => {
            // Arrange
            const personIdentifier = "PASBG-123456789";

            // Act
            const result =
                parseEauthUniqueIdentificationNumber(personIdentifier);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for a tax identification identifier", () => {
            // Arrange
            const personIdentifier = "TINBG-1010101010";

            // Act
            const result =
                parseEauthUniqueIdentificationNumber(personIdentifier);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null when the identification number is not ten digits", () => {
            // Arrange
            const personIdentifier = "PNOBG-10101";

            // Act
            const result =
                parseEauthUniqueIdentificationNumber(personIdentifier);

            // Assert
            expect(result).toBeNull();
        });

        it("returns null for an identifier without a known prefix", () => {
            // Arrange
            const personIdentifier = "1010101010";

            // Act
            const result =
                parseEauthUniqueIdentificationNumber(personIdentifier);

            // Assert
            expect(result).toBeNull();
        });
    });
});

describe("parseEauthPersonName", () => {
    describe("success", () => {
        it("splits a three-part Bulgarian name into first, middle and last", () => {
            // Arrange
            const personName = "Иван Иванов Петров";

            // Act
            const result = parseEauthPersonName(personName);

            // Assert
            expect(result).toEqual({
                firstName: "Иван",
                lastName: "Петров",
                middleName: "Иванов",
            });
        });

        it("treats the second part of a two-part name as the last name", () => {
            // Arrange
            const personName = "Иван Петров";

            // Act
            const result = parseEauthPersonName(personName);

            // Assert
            expect(result).toEqual({
                firstName: "Иван",
                lastName: "Петров",
                middleName: null,
            });
        });

        it("keeps a single-part name as the first name", () => {
            // Arrange
            const personName = "Иван";

            // Act
            const result = parseEauthPersonName(personName);

            // Assert
            expect(result).toEqual({
                firstName: "Иван",
                lastName: null,
                middleName: null,
            });
        });

        it("keeps every part beyond the middle name in the last name", () => {
            // Arrange
            const personName = "Иван Иванов Петров Георгиев";

            // Act
            const result = parseEauthPersonName(personName);

            // Assert
            expect(result).toEqual({
                firstName: "Иван",
                lastName: "Петров Георгиев",
                middleName: "Иванов",
            });
        });

        it("ignores surrounding and repeated whitespace", () => {
            // Arrange
            const personName = "  Иван   Иванов  Петров ";

            // Act
            const result = parseEauthPersonName(personName);

            // Assert
            expect(result).toEqual({
                firstName: "Иван",
                lastName: "Петров",
                middleName: "Иванов",
            });
        });

        it("returns an empty first name for an empty person name", () => {
            // Arrange
            const personName = "";

            // Act
            const result = parseEauthPersonName(personName);

            // Assert
            expect(result).toEqual({
                firstName: "",
                lastName: null,
                middleName: null,
            });
        });
    });
});
