import { describe, expect, it, vi } from "vitest";

const { codeListFixture } = vi.hoisted(() => ({
    codeListFixture: [
        { value: "BOTH", en: "English label", bg: "Bulgarian label" },
        { value: "BG-ONLY", en: "", bg: "Bulgarian only" },
        { value: "EN-ONLY", en: "English only", bg: "" },
        { value: "VALUE-ONLY", en: "", bg: "" },
    ],
}));

vi.mock(
    "../../application/providers/eforms/sdk/generated/codelists.generated",
    () => ({
        vendoredCodelists: {
            "1.14.0": { "test-list": codeListFixture },
        },
    }),
);

const { loadCodelistOptions } = await import(
    "../../application/providers/eforms/sdk/load-codelist"
);

const sdkVersion = "1.14.0";
const codeListId = "test-list";

describe("loadCodelistOptions", () => {
    describe("success", () => {
        it("returns the English and Bulgarian labels of a code that has both", () => {
            // Arrange
            const [bothTranslations] = codeListFixture;

            // Act
            const options = loadCodelistOptions(sdkVersion, codeListId);

            // Assert
            expect(options?.[0]).toEqual({
                value: bothTranslations.value,
                label: { en: bothTranslations.en, bg: bothTranslations.bg },
            });
        });

        it("fills the English label from the Bulgarian one when English is empty", () => {
            // Arrange
            const [, bulgarianOnly] = codeListFixture;

            // Act
            const options = loadCodelistOptions(sdkVersion, codeListId);

            // Assert
            expect(options?.[1]).toEqual({
                value: bulgarianOnly.value,
                label: { en: bulgarianOnly.bg, bg: bulgarianOnly.bg },
            });
        });

        it("fills the Bulgarian label from the English one when Bulgarian is empty", () => {
            // Arrange
            const [, , englishOnly] = codeListFixture;

            // Act
            const options = loadCodelistOptions(sdkVersion, codeListId);

            // Assert
            expect(options?.[2]).toEqual({
                value: englishOnly.value,
                label: { en: englishOnly.en, bg: englishOnly.en },
            });
        });

        it("uses the code value as both labels when neither translation is present", () => {
            // Arrange
            const [, , , valueOnly] = codeListFixture;

            // Act
            const options = loadCodelistOptions(sdkVersion, codeListId);

            // Assert
            expect(options?.[3]).toEqual({
                value: valueOnly.value,
                label: { en: valueOnly.value, bg: valueOnly.value },
            });
        });

        it("returns null for a code list that is not vendored", () => {
            // Arrange
            const unvendoredCodeListId = "unvendored-list";

            // Act
            const options = loadCodelistOptions(
                sdkVersion,
                unvendoredCodeListId,
            );

            // Assert
            expect(options).toBeNull();
        });

        it("returns null for an sdk version without vendored code lists", () => {
            // Arrange
            const unvendoredSdkVersion = "0.0.0";

            // Act
            const options = loadCodelistOptions(
                unvendoredSdkVersion,
                codeListId,
            );

            // Assert
            expect(options).toBeNull();
        });
    });
});
