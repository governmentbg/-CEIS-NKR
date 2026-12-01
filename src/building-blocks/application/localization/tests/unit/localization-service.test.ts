import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({
    cookies: vi.fn(),
}));

import { cookies } from "next/headers";

import { languageCookieName } from "../../language-cookie";
import {
    getRequestLocale,
    parseAcceptLanguage,
    parseLocale,
} from "../../localization-service";

const cookiesMock = vi.mocked(cookies);

beforeEach(() => {
    vi.clearAllMocks();
});

describe("parseLocale", () => {
    describe("success", () => {
        it("returns the base locale of a supported regional locale", () => {
            // Arrange
            const value = "EN-us";

            // Act
            const result = parseLocale(value);

            // Assert
            expect(result).toBe("en");
        });
    });
});

describe("parseAcceptLanguage", () => {
    describe("success", () => {
        it("returns null for a missing header", () => {
            // Arrange
            const acceptLanguage = null;

            // Act
            const result = parseAcceptLanguage(acceptLanguage);

            // Assert
            expect(result).toBeNull();
        });

        it("returns the first supported language, skipping unsupported ones and quality weights", () => {
            // Arrange
            const acceptLanguage = "de-DE;q=1, bg-BG;q=0.8, en;q=0.5";

            // Act
            const result = parseAcceptLanguage(acceptLanguage);

            // Assert
            expect(result).toBe("bg");
        });

        it("returns null when no listed language is supported", () => {
            // Arrange
            const acceptLanguage = "de-DE, fr;q=0.7";

            // Act
            const result = parseAcceptLanguage(acceptLanguage);

            // Assert
            expect(result).toBeNull();
        });
    });
});

describe("getRequestLocale", () => {
    describe("success", () => {
        it("returns the locale stored in the language cookie", async () => {
            // Arrange
            const storedLocale = "en";
            const get = vi.fn().mockReturnValue({ value: storedLocale });
            cookiesMock.mockResolvedValue({ get } as unknown as Awaited<
                ReturnType<typeof cookies>
            >);

            // Act
            const result = await getRequestLocale();

            // Assert
            expect(result).toBe(storedLocale);
            expect(get).toHaveBeenCalledWith(languageCookieName);
        });
    });
});
