import { describe, expect, it } from "vitest";

import { str } from "../../keywords";
import type { LanguageCatalogue } from "../../language-catalogue";
import {
    createTranslator,
    translateErrorMessageKeyword,
} from "../../translator-core";

const maxCountKeyword = str.core.validation.maxCount;
const maxCountTranslation = "Up to {{max}} items";

const rangeKeyword = str.concessions.errors.contractTermExtensionExceeded;

const languageCatalogue = {
    [maxCountKeyword]: maxCountTranslation,
    [rangeKeyword]: "From {{initial}} up to {{max}}",
} as LanguageCatalogue;

describe("createTranslator", () => {
    describe("success", () => {
        it("returns the keyword itself when the catalogue has no translation for it", () => {
            // Arrange
            const t = createTranslator(languageCatalogue);
            const missingKeyword = str.core.validation.duplicate;

            // Act
            const result = t(missingKeyword);

            // Assert
            expect(result).toBe(missingKeyword);
        });

        it("keeps a placeholder whose value is missing or null", () => {
            // Arrange
            const t = createTranslator(languageCatalogue);
            const values = { max: null };

            // Act
            const result = t(maxCountKeyword, values);

            // Assert
            expect(result).toBe(maxCountTranslation);
        });
    });
});

describe("translateErrorMessageKeyword", () => {
    describe("success", () => {
        it("translates the keyword without values when its placeholder carries no name", () => {
            // Arrange
            const t = createTranslator(languageCatalogue);
            const messageKeyword = `${maxCountKeyword}|:5`;

            // Act
            const result = translateErrorMessageKeyword(messageKeyword, t);

            // Assert
            expect(result).toBe(maxCountTranslation);
        });

        it("translates the keyword without values when its placeholder carries no value separator", () => {
            // Arrange
            const t = createTranslator(languageCatalogue);
            const messageKeyword = `${maxCountKeyword}|max`;

            // Act
            const result = translateErrorMessageKeyword(messageKeyword, t);

            // Assert
            expect(result).toBe(maxCountTranslation);
        });

        it("interpolates the value of its single placeholder", () => {
            // Arrange
            const t = createTranslator(languageCatalogue);
            const messageKeyword = `${maxCountKeyword}|max:5`;

            // Act
            const result = translateErrorMessageKeyword(messageKeyword, t);

            // Assert
            expect(result).toBe("Up to 5 items");
        });

        it("interpolates the value of every placeholder it carries", () => {
            // Arrange
            const t = createTranslator(languageCatalogue);
            const messageKeyword = `${rangeKeyword}|initial:120|max:160`;

            // Act
            const result = translateErrorMessageKeyword(messageKeyword, t);

            // Assert
            expect(result).toBe("From 120 up to 160");
        });
    });
});
