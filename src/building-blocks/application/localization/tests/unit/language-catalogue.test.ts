import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { str, translationKeys } from "../../keywords";
import type { LanguageCatalogue } from "../../language-catalogue";

const appBaseUrl = "https://registry.example.test";
const fetchMock = vi.fn<typeof fetch>();

function catalogueOf(translation: string): LanguageCatalogue {
    return { [str.core.productName]: translation } as LanguageCatalogue;
}

function jsonResponse(body: unknown): Response {
    return new Response(JSON.stringify(body), { status: 200 });
}

async function loadFreshLanguageCatalogue(locale: string) {
    const { loadLanguageCatalogue } = await import("../../language-catalogue");

    return loadLanguageCatalogue(locale);
}

beforeEach(() => {
    vi.resetModules();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("APP_BASE_URL", appBaseUrl);
});

afterEach(() => {
    vi.doUnmock("@/building-blocks/infrastructure/environment");
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
});

describe("loadLanguageCatalogue", () => {
    describe("success", () => {
        it("fetches the locale's catalogue from the application and re-reads it on every call outside production", async () => {
            // Arrange
            const locale = "en";
            const englishCatalogue = catalogueOf(
                "National Concessions Registry",
            );
            fetchMock.mockImplementation(async () =>
                jsonResponse(englishCatalogue),
            );
            const { loadLanguageCatalogue } = await import(
                "../../language-catalogue"
            );

            // Act
            const firstResult = await loadLanguageCatalogue(locale);
            const secondResult = await loadLanguageCatalogue(locale);

            // Assert
            expect(firstResult).toEqual(englishCatalogue);
            expect(secondResult).toEqual(englishCatalogue);
            expect(fetchMock).toHaveBeenCalledTimes(2);
            expect(fetchMock).toHaveBeenCalledWith(
                new URL(`/languages/${locale}.json`, appBaseUrl),
                { cache: "no-store" },
            );
        });

        it("keeps a fetched catalogue for the process lifetime in production", async () => {
            // Arrange
            vi.stubEnv("NODE_ENV", "production");
            const locale = "en";
            const englishCatalogue = catalogueOf(
                "National Concessions Registry",
            );
            fetchMock.mockImplementation(async () =>
                jsonResponse(englishCatalogue),
            );
            const { loadLanguageCatalogue } = await import(
                "../../language-catalogue"
            );

            // Act
            await loadLanguageCatalogue(locale);
            const result = await loadLanguageCatalogue(locale);

            // Assert
            expect(result).toEqual(englishCatalogue);
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });

        it("falls back to the default-culture catalogue when the locale has no catalogue", async () => {
            // Arrange
            const bulgarianCatalogue = catalogueOf(
                "Национален концесионен регистър",
            );
            fetchMock.mockImplementation(async (input) =>
                String(input).endsWith("/languages/bg.json")
                    ? jsonResponse(bulgarianCatalogue)
                    : new Response(null, { status: 404 }),
            );

            // Act
            const result = await loadFreshLanguageCatalogue("en");

            // Assert
            expect(result).toEqual(bulgarianCatalogue);
            expect(fetchMock).toHaveBeenCalledWith(
                new URL("/languages/bg.json", appBaseUrl),
                { cache: "no-store" },
            );
        });

        it("falls back to the keywords themselves when the default-culture catalogue fails to load", async () => {
            // Arrange
            fetchMock.mockResolvedValue(
                new Response(null, {
                    status: 500,
                    statusText: "Internal Server Error",
                }),
            );

            // Act
            const result = await loadFreshLanguageCatalogue("bg");

            // Assert
            expect(result).toEqual(
                Object.fromEntries(translationKeys.map((key) => [key, key])),
            );
        });

        it("falls back to the keywords themselves when resolving the catalogue throws unexpectedly", async () => {
            // Arrange
            vi.doMock("@/building-blocks/infrastructure/environment", () => ({
                isProductionEnvironment: () => {
                    throw new Error("environment unavailable");
                },
            }));
            fetchMock.mockResolvedValue(
                jsonResponse(catalogueOf("Translated")),
            );

            // Act
            const result = await loadFreshLanguageCatalogue("en");

            // Assert
            expect(result).toEqual(
                Object.fromEntries(translationKeys.map((key) => [key, key])),
            );
        });
    });
});
