import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    headersMock,
    isDevelopmentAuthModeMock,
    redirectMock,
    setRequestLanguageMock,
    signInWithEmailAndPasswordMock,
} = vi.hoisted(() => ({
    headersMock: vi.fn(),
    isDevelopmentAuthModeMock: vi.fn(),
    redirectMock: vi.fn(),
    setRequestLanguageMock: vi.fn(),
    signInWithEmailAndPasswordMock: vi.fn(),
}));

vi.mock("next/headers", () => ({
    headers: headersMock,
}));

vi.mock("next/navigation", () => ({
    redirect: redirectMock,
}));

vi.mock(
    "@/building-blocks/application/localization",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/application/localization")
        >()),
        setRequestLanguage: setRequestLanguageMock,
    }),
);

vi.mock(
    "@/building-blocks/infrastructure/authentication",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/authentication")
        >()),
        authenticationService: {
            signInWithEmailAndPassword: signInWithEmailAndPasswordMock,
        },
        isDevelopmentAuthMode: isDevelopmentAuthModeMock,
    }),
);

import { str } from "@/building-blocks/application/localization";
import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { loginWithEmailAndPassword } from "../../application/login.action";

const requestHeaders = new Headers();
const email = "citizen@example.test";
const password = "correct-horse-battery";
const returnUrl = "/procedures";
const userCulture = "bg";

beforeEach(() => {
    vi.clearAllMocks();
    isDevelopmentAuthModeMock.mockReturnValue(true);
    headersMock.mockResolvedValue(requestHeaders);
    signInWithEmailAndPasswordMock.mockResolvedValue({ culture: userCulture });
});

describe("loginWithEmailAndPassword", () => {
    describe("success", () => {
        it("signs the user in, applies their language and redirects to the return url", async () => {
            // Arrange
            const input = { email, password, returnUrl };

            // Act
            await loginWithEmailAndPassword(input);

            // Assert
            expect(signInWithEmailAndPasswordMock).toHaveBeenCalledWith({
                email,
                password,
                requestHeaders,
            });
            expect(setRequestLanguageMock).toHaveBeenCalledWith(userCulture);
            expect(redirectMock).toHaveBeenCalledWith(returnUrl);
        });
    });

    describe("failure", () => {
        it("rejects the login when development login is disabled without signing in", async () => {
            // Arrange
            const input = { email, password, returnUrl };
            isDevelopmentAuthModeMock.mockReturnValue(false);

            // Act
            const result = await loginWithEmailAndPassword(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.core.auth.developmentLoginDisabled,
            );
            expect(signInWithEmailAndPasswordMock).not.toHaveBeenCalled();
            expect(redirectMock).not.toHaveBeenCalled();
        });
    });
});
