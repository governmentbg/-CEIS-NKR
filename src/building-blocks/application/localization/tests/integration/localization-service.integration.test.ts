import { beforeEach, describe, expect, it } from "vitest";
import { cookieSetMock } from "@/tests/integration/module-test-doubles";
import type { CultureType } from "../../../../domain/culture-type";
import { languageCookieName } from "../../language-cookie";
import { setLanguageCookie } from "../../localization-service";

beforeEach(() => {
    cookieSetMock.mockClear();
});

describe("setLanguageCookie", () => {
    describe("success", () => {
        it("writes the language cookie for the whole site", async () => {
            // Arrange
            const language: CultureType = "en";

            // Act
            await setLanguageCookie(language);

            // Assert
            expect(cookieSetMock).toHaveBeenCalledTimes(1);
            expect(cookieSetMock).toHaveBeenCalledWith(
                languageCookieName,
                language,
                expect.objectContaining({ path: "/" }),
            );
        });
    });
});
