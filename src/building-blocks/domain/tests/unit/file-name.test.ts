import { describe, expect, it } from "vitest";

import { splitFileName } from "../../file-name";

describe("splitFileName", () => {
    describe("success", () => {
        it("splits a name at its last dot into base name and extension", () => {
            // Arrange
            const name = "contract.final.pdf";

            // Act
            const result = splitFileName(name);

            // Assert
            expect(result).toEqual({
                baseName: "contract.final",
                extension: "pdf",
            });
        });

        it("returns a null extension when the name has no dot", () => {
            // Arrange
            const name = "README";

            // Act
            const result = splitFileName(name);

            // Assert
            expect(result).toEqual({ baseName: "README", extension: null });
        });

        it("returns a null extension for a dot-prefixed name such as a hidden file", () => {
            // Arrange
            const name = ".gitignore";

            // Act
            const result = splitFileName(name);

            // Assert
            expect(result).toEqual({ baseName: ".gitignore", extension: null });
        });

        it("returns a null extension when the name ends with a dot", () => {
            // Arrange
            const name = "notes.";

            // Act
            const result = splitFileName(name);

            // Assert
            expect(result).toEqual({ baseName: "notes.", extension: null });
        });
    });
});
