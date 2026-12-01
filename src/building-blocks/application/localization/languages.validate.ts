import { readdir, readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { compareOrdinal } from "../../domain/compare-ordinal";

type LanguageCatalogue = Record<string, unknown>;
type TranslationKeysModule = typeof import("./keywords");

const languageCataloguesDirectory = join(process.cwd(), "public", "languages");
const { translationKeys } = (await import(
    new URL("./keywords.ts", import.meta.url).href
)) as TranslationKeysModule;
const expectedKeys = new Set<string>(translationKeys);

function isLanguageCatalogue(value: unknown): value is LanguageCatalogue {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function compareLanguageCatalogueKeys(languageCatalogue: LanguageCatalogue) {
    const actualKeys = new Set(Object.keys(languageCatalogue));

    return {
        extraKeys: [...actualKeys]
            .filter((key) => !expectedKeys.has(key))
            .sort(compareOrdinal),
        missingKeys: translationKeys
            .filter((key) => !actualKeys.has(key))
            .sort(compareOrdinal),
        nonStringValueKeys: Object.entries(languageCatalogue)
            .filter(([, value]) => typeof value !== "string")
            .map(([key]) => key)
            .sort(compareOrdinal),
    };
}

async function readLanguageCatalogue(
    fileName: string,
): Promise<LanguageCatalogue> {
    const filePath = join(languageCataloguesDirectory, fileName);
    const fileContents = await readFile(filePath, "utf8");
    const parsedValue: unknown = JSON.parse(fileContents);

    if (!isLanguageCatalogue(parsedValue)) {
        throw new Error(`${fileName} must contain a JSON object.`);
    }

    return parsedValue;
}

function formatValidationErrors(
    fileName: string,
    validationResult: ReturnType<typeof compareLanguageCatalogueKeys>,
): string[] {
    const errors: string[] = [];

    if (validationResult.missingKeys.length > 0) {
        errors.push(
            `${fileName} is missing keys: ${validationResult.missingKeys.join(", ")}`,
        );
    }

    if (validationResult.extraKeys.length > 0) {
        errors.push(
            `${fileName} has unknown keys: ${validationResult.extraKeys.join(", ")}`,
        );
    }

    if (validationResult.nonStringValueKeys.length > 0) {
        errors.push(
            `${fileName} has non-string values for keys: ${validationResult.nonStringValueKeys.join(", ")}`,
        );
    }

    return errors;
}

async function validateLanguages() {
    const fileNames = (await readdir(languageCataloguesDirectory))
        .filter((fileName) => fileName.endsWith(".json"))
        .sort(compareOrdinal);

    if (fileNames.length === 0) {
        throw new Error("No language catalogue JSON files were found.");
    }

    const errors: string[] = [];

    for (const fileName of fileNames) {
        try {
            const languageCatalogue = await readLanguageCatalogue(fileName);
            const validationResult =
                compareLanguageCatalogueKeys(languageCatalogue);

            errors.push(...formatValidationErrors(fileName, validationResult));
        } catch (error) {
            errors.push(
                `${basename(fileName)} could not be validated: ${error instanceof Error ? error.message : String(error)}`,
            );
        }
    }

    if (errors.length > 0) {
        throw new Error(errors.join("\n"));
    }

    console.log(`Validated ${fileNames.length} language catalogues.`);
}

await validateLanguages();
