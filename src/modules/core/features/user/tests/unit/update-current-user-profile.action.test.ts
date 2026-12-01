import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    setRequestLanguage,
    str,
} from "@/building-blocks/application/localization";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { updateCurrentUserProfileUseCase } from "../../application/update-current-user-profile/update-current-user-profile";
import { updateCurrentUserProfileAction } from "../../application/update-current-user-profile/update-current-user-profile.action";

const mocks = vi.hoisted(() => ({
    revalidatePath: vi.fn(),
    featureFlags: { canChangeLanguage: false },
}));

vi.mock("next/cache", () => ({
    revalidatePath: mocks.revalidatePath,
}));

vi.mock("@/building-blocks/application/feature-flags", () => ({
    featureFlags: mocks.featureFlags,
}));

vi.mock(
    "@/building-blocks/application/localization",
    async (importOriginal) => ({
        ...(await importOriginal()),
        setRequestLanguage: vi.fn(),
    }),
);

vi.mock(
    "@/building-blocks/infrastructure/authorization",
    async (importOriginal) => ({
        ...(await importOriginal()),
        authorizationService: {
            getRequiredCurrentUserContext: vi.fn(),
        },
    }),
);

vi.mock(
    "../../application/update-current-user-profile/update-current-user-profile",
    () => ({
        updateCurrentUserProfileUseCase: vi.fn(),
    }),
);

const userId = "11111111-1111-7111-8111-111111111111";

function validFormInput(culture: string) {
    return {
        email: "ivan@example.test",
        culture,
        firstName: "Ivan",
        lastName: "Ivanov",
        middleName: "",
        phone: "",
        workPosition: "",
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    mocks.featureFlags.canChangeLanguage = false;
    vi.mocked(
        authorizationService.getRequiredCurrentUserContext,
    ).mockResolvedValue({
        culture: "bg",
        id: userId,
    } as never);
    vi.mocked(updateCurrentUserProfileUseCase).mockResolvedValue(success());
});

describe("updateCurrentUserProfileAction", () => {
    describe("success", () => {
        it("applies the profile, switches the request language and revalidates the page", async () => {
            // Arrange
            mocks.featureFlags.canChangeLanguage = true;
            const culture = "en";

            // Act
            const result = await updateCurrentUserProfileAction(
                validFormInput(culture),
            );

            // Assert
            expectSuccessResult(result);
            expect(updateCurrentUserProfileUseCase).toHaveBeenCalledWith(
                expect.objectContaining({ culture, userId }),
            );
            expect(setRequestLanguage).toHaveBeenCalledWith(culture);
            expect(mocks.revalidatePath).toHaveBeenCalledWith("/user-profile");
        });

        it("keeps the current language when the language change is disabled", async () => {
            // Arrange
            const culture = "bg";

            // Act
            const result = await updateCurrentUserProfileAction(
                validFormInput(culture),
            );

            // Assert
            expectSuccessResult(result);
            expect(setRequestLanguage).toHaveBeenCalledWith(culture);
        });
    });

    describe("failure", () => {
        it("rejects invalid form input before loading the current user", async () => {
            // Arrange
            const invalidInput = {
                ...validFormInput("bg"),
                email: "not-an-email",
            };

            // Act
            const result = await updateCurrentUserProfileAction(invalidInput);

            // Assert
            expectFailureResult(result);
            expect(
                authorizationService.getRequiredCurrentUserContext,
            ).not.toHaveBeenCalled();
            expect(updateCurrentUserProfileUseCase).not.toHaveBeenCalled();
        });

        it("refuses a language change while the language switch is disabled", async () => {
            // Arrange
            mocks.featureFlags.canChangeLanguage = false;

            // Act
            const result = await updateCurrentUserProfileAction(
                validFormInput("en"),
            );

            // Assert
            expectFailureResult(result);
            expect(result.error.kind).toBe(failureKind.state);
            expect(result.error.messageKeyword).toBe(
                str.core.validation.invalid,
            );
            expect(updateCurrentUserProfileUseCase).not.toHaveBeenCalled();
        });

        it("returns the failure of the use case without switching the language", async () => {
            // Arrange
            mocks.featureFlags.canChangeLanguage = true;
            const useCaseFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: str.core.userProfile.updateFailed,
            });
            vi.mocked(updateCurrentUserProfileUseCase).mockResolvedValue(
                useCaseFailure,
            );

            // Act
            const result = await updateCurrentUserProfileAction(
                validFormInput("en"),
            );

            // Assert
            expect(result).toBe(useCaseFailure);
            expect(setRequestLanguage).not.toHaveBeenCalled();
            expect(mocks.revalidatePath).not.toHaveBeenCalled();
        });
    });
});
