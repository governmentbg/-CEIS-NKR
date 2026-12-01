import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    headersMock,
    redirectMock,
    registerWithEmailAndPasswordUseCaseMock,
    getRequestIpAddressMock,
    isDevelopmentAuthModeMock,
    setRequestLanguageMock,
    signInWithEmailAndPasswordMock,
} = vi.hoisted(() => ({
    headersMock: vi.fn(),
    redirectMock: vi.fn(),
    registerWithEmailAndPasswordUseCaseMock: vi.fn(),
    getRequestIpAddressMock: vi.fn(),
    isDevelopmentAuthModeMock: vi.fn(),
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

vi.mock("@/building-blocks/infrastructure/http", () => ({
    getRequestIpAddress: getRequestIpAddressMock,
}));

vi.mock("../../application/register", () => ({
    registerWithEmailAndPasswordUseCase:
        registerWithEmailAndPasswordUseCaseMock,
}));

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { registerWithEmailAndPassword } from "../../application/register.action";

const requestHeaders = new Headers();
const ipAddress = "203.0.113.9";
const email = "citizen@example.test";
const password = "correct-horse-battery";
const uniqueIdentificationNumber = "1234567890";
const returnUrl = "/procedures";
const userCulture = "en";

function buildInput() {
    return { email, password, returnUrl, uniqueIdentificationNumber };
}

beforeEach(() => {
    vi.clearAllMocks();
    isDevelopmentAuthModeMock.mockReturnValue(true);
    headersMock.mockResolvedValue(requestHeaders);
    getRequestIpAddressMock.mockResolvedValue(ipAddress);
    registerWithEmailAndPasswordUseCaseMock.mockResolvedValue(success());
    signInWithEmailAndPasswordMock.mockResolvedValue({ culture: userCulture });
});

describe("registerWithEmailAndPassword", () => {
    describe("success", () => {
        it("signs the new user in, applies their language and redirects to the return url", async () => {
            // Arrange
            const input = buildInput();

            // Act
            await registerWithEmailAndPassword(input);

            // Assert
            expect(
                registerWithEmailAndPasswordUseCaseMock,
            ).toHaveBeenCalledWith({
                email,
                password,
                uniqueIdentificationNumber,
                ipAddress,
            });
            expect(signInWithEmailAndPasswordMock).toHaveBeenCalledWith({
                email,
                password,
                requestHeaders,
            });
            expect(setRequestLanguageMock).toHaveBeenCalledWith(userCulture);
            expect(redirectMock).toHaveBeenCalledWith(returnUrl);
        });

        it("redirects to the return url without changing the language when the new user cannot be signed in", async () => {
            // Arrange
            const input = buildInput();
            signInWithEmailAndPasswordMock.mockRejectedValue(
                new Error("session not created"),
            );

            // Act
            await registerWithEmailAndPassword(input);

            // Assert
            expect(setRequestLanguageMock).not.toHaveBeenCalled();
            expect(redirectMock).toHaveBeenCalledWith(returnUrl);
        });
    });

    describe("failure", () => {
        it("returns the registration failure without signing in or redirecting", async () => {
            // Arrange
            const input = buildInput();
            const registrationFailure = failure({
                kind: failureKind.state,
                messageKeyword: str.core.auth.registrationFailed,
            });
            registerWithEmailAndPasswordUseCaseMock.mockResolvedValue(
                registrationFailure,
            );

            // Act
            const result = await registerWithEmailAndPassword(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result).toBe(registrationFailure);
            expect(signInWithEmailAndPasswordMock).not.toHaveBeenCalled();
            expect(redirectMock).not.toHaveBeenCalled();
        });
    });
});
