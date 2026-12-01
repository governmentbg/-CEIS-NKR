import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { featureFlags } from "@/building-blocks/application/feature-flags";
import {
    type CultureType,
    defaultCulture,
} from "@/building-blocks/domain/culture-type";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { cookieSetMock } from "@/tests/integration/module-test-doubles";
import { createConcedent } from "@/tests/integration/shared-initial-data-factory";
import { signOut } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { changeLanguageAction } from "../../application/change-language/change-language.action";
import { userTestingRepository } from "./user-testing-repository";

const originalCanChangeLanguage = featureFlags.canChangeLanguage;

async function signInAsNewConcedentEmployee(): Promise<string> {
    const concedent = await createConcedent({
        organizationName: uniqueName("Language Municipality"),
        concedentName: uniqueName("Language Concedent"),
        signInAsConcedent: true,
    });

    return concedent.employeeUserId;
}

beforeEach(() => {
    featureFlags.canChangeLanguage = true;
});

afterEach(() => {
    featureFlags.canChangeLanguage = originalCanChangeLanguage;
});

describe("changeLanguageAction", () => {
    describe("success", () => {
        it("persists the culture on the signed-in user and writes the language cookie", async () => {
            // Arrange
            const userId = await signInAsNewConcedentEmployee();
            const culture: CultureType = "en";
            cookieSetMock.mockClear();

            // Act
            const result = await changeLanguageAction(culture);

            // Assert
            expectSuccessResult(result);
            const persisted = await userTestingRepository.findById(userId);
            expect(persisted?.culture).toBe(culture);
            expect(cookieSetMock).toHaveBeenCalledWith(
                expect.any(String),
                culture,
                expect.objectContaining({ path: "/" }),
            );
        });

        it("writes only the language cookie for an anonymous visitor", async () => {
            // Arrange
            signOut();
            const culture: CultureType = "en";
            cookieSetMock.mockClear();

            // Act
            const result = await changeLanguageAction(culture);

            // Assert
            expectSuccessResult(result);
            expect(cookieSetMock).toHaveBeenCalledTimes(1);
            expect(cookieSetMock).toHaveBeenCalledWith(
                expect.any(String),
                culture,
                expect.objectContaining({ path: "/" }),
            );
        });
    });

    describe("failure", () => {
        it("rejects a language change while the language feature is disabled", async () => {
            // Arrange
            const userId = await signInAsNewConcedentEmployee();
            featureFlags.canChangeLanguage = false;
            cookieSetMock.mockClear();

            // Act
            const result = await changeLanguageAction("en");

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const persisted = await userTestingRepository.findById(userId);
            expect(persisted?.culture).toBe(defaultCulture);
            expect(cookieSetMock).not.toHaveBeenCalled();
        });

        it("rejects an unsupported culture", async () => {
            // Arrange
            const userId = await signInAsNewConcedentEmployee();
            const unsupportedCulture = "fr" as CultureType;
            cookieSetMock.mockClear();

            // Act
            const result = await changeLanguageAction(unsupportedCulture);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            const persisted = await userTestingRepository.findById(userId);
            expect(persisted?.culture).toBe(defaultCulture);
            expect(cookieSetMock).not.toHaveBeenCalled();
        });
    });
});
