import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("node:fs/promises", () => ({
    readdir: vi.fn(),
    readFile: vi.fn(),
}));

import { readdir, readFile } from "node:fs/promises";

import { translationKeys } from "../../keywords";

const readdirMock = vi.mocked(readdir) as unknown as ReturnType<
    typeof vi.fn<(path: string) => Promise<string[]>>
>;
const readFileMock = vi.mocked(readFile) as unknown as ReturnType<
    typeof vi.fn<(path: string, encoding: string) => Promise<string>>
>;
const languageCataloguesDirectory = join(process.cwd(), "public", "languages");
const completeCatalogue = Object.fromEntries(
    translationKeys.map((key) => [key, key]),
);

async function runValidation(): Promise<void> {
    vi.resetModules();
    await import("../../languages.validate");
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "log").mockImplementation(() => undefined);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("languages.validate", () => {
    describe("success", () => {
        it("validates every JSON catalogue holding exactly the expected string keys", async () => {
            // Arrange
            const fileName = "bg.json";
            readdirMock.mockResolvedValue([fileName, "README.txt"]);
            readFileMock.mockResolvedValue(JSON.stringify(completeCatalogue));

            // Act
            await runValidation();

            // Assert
            expect(readdirMock).toHaveBeenCalledWith(
                languageCataloguesDirectory,
            );
            expect(readFileMock).toHaveBeenCalledTimes(1);
            expect(readFileMock).toHaveBeenCalledWith(
                join(languageCataloguesDirectory, fileName),
                "utf8",
            );
            expect(console.log).toHaveBeenCalledWith(
                "Validated 1 language catalogues.",
            );
        });
    });

    describe("failure", () => {
        it("rejects a directory without JSON catalogues", async () => {
            // Arrange
            readdirMock.mockResolvedValue(["README.txt"]);

            // Act
            const validation = runValidation();

            // Assert
            await expect(validation).rejects.toThrow(
                "No language catalogue JSON files were found.",
            );
            expect(readFileMock).not.toHaveBeenCalled();
        });

        it("reports missing, unknown and non-string keys of a catalogue", async () => {
            // Arrange
            const fileName = "en.json";
            const [missingKey, nonStringKey] = translationKeys;
            const unknownKey = "str_unknown_key";
            const { [missingKey]: _missing, ...remainingCatalogue } =
                completeCatalogue;
            readdirMock.mockResolvedValue([fileName]);
            readFileMock.mockResolvedValue(
                JSON.stringify({
                    ...remainingCatalogue,
                    [nonStringKey]: 42,
                    [unknownKey]: "Unknown",
                }),
            );

            // Act
            const validation = runValidation();

            // Assert
            await expect(validation).rejects.toThrow(
                [
                    `${fileName} is missing keys: ${missingKey}`,
                    `${fileName} has unknown keys: ${unknownKey}`,
                    `${fileName} has non-string values for keys: ${nonStringKey}`,
                ].join("\n"),
            );
            expect(console.log).not.toHaveBeenCalled();
        });

        it("reports a catalogue that is not a JSON object", async () => {
            // Arrange
            const fileName = "en.json";
            readdirMock.mockResolvedValue([fileName]);
            readFileMock.mockResolvedValue("[]");

            // Act
            const validation = runValidation();

            // Assert
            await expect(validation).rejects.toThrow(
                `${fileName} could not be validated: ${fileName} must contain a JSON object.`,
            );
        });

        it("reports a catalogue that could not be read with a non-error reason", async () => {
            // Arrange
            const fileName = "en.json";
            const reason = "disk unavailable";
            readdirMock.mockResolvedValue([fileName]);
            readFileMock.mockRejectedValue(reason);

            // Act
            const validation = runValidation();

            // Assert
            await expect(validation).rejects.toThrow(
                `${fileName} could not be validated: ${reason}`,
            );
        });
    });
});
