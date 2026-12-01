import { verifyPassword } from "better-auth/crypto";
import { beforeEach, describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { redirectMock } from "@/tests/integration/module-test-doubles";
import { signOut } from "@/tests/integration/test-auth";
import { uniqueEmail } from "@/tests/integration/unique-fixture-data";
import { userTestingRepository } from "../../../user/tests/integration/user-testing-repository";
import { registerWithEmailAndPassword } from "../../application/register.action";
import { authenticationTestingRepository } from "./authentication-testing-repository";

beforeEach(() => {
    redirectMock.mockClear();
});

describe("registerWithEmailAndPassword", () => {
    describe("success", () => {
        it("creates the account and redirects to the return url", async () => {
            // Arrange
            const email = "registrant@ncr.local";
            const uniqueIdentificationNumber = "2222222222";
            const password = "password123";
            const returnUrl = "/invitation-accept/abc";
            signOut();

            // Act
            await registerWithEmailAndPassword({
                email,
                uniqueIdentificationNumber,
                password,
                returnUrl,
            });

            // Assert
            expect(redirectMock).toHaveBeenCalledWith(returnUrl);
            const persisted = await userTestingRepository.findByEmail(email);
            expect(persisted).toBeDefined();
            if (!persisted) {
                throw new Error("Expected the registered user to be persisted");
            }
            expect(persisted.email).toBe(email);
            const sessionCount =
                await authenticationTestingRepository.countSessions(
                    persisted.id,
                );
            expect(sessionCount).toBe(1);
            const credentialAccount =
                await authenticationTestingRepository.findCredentialAccount(
                    persisted.id,
                );
            const passwordMatches = await verifyPassword({
                hash: credentialAccount?.password ?? "",
                password,
            });
            expect(passwordMatches).toBe(true);
        });
    });

    describe("failure", () => {
        it("rejects a unique identification number with an invalid format", async () => {
            // Arrange
            signOut();

            // Act
            const result = await registerWithEmailAndPassword({
                email: "invalid-uin@ncr.local",
                uniqueIdentificationNumber: "abc",
                password: "password123",
                returnUrl: "/invitation-accept/abc",
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["uniqueIdentificationNumber"]],
            });
        });

        it("rejects a registration attempt while the saml authentication mode is active", async () => {
            // Arrange
            const email = uniqueEmail("saml-mode-registrant");
            const originalAuthMode = process.env.AUTH_MODE;
            process.env.AUTH_MODE = "saml";
            signOut();

            // Act
            let result: Awaited<
                ReturnType<typeof registerWithEmailAndPassword>
            >;
            try {
                result = await registerWithEmailAndPassword({
                    email,
                    uniqueIdentificationNumber: "4444444444",
                    password: "password123",
                    returnUrl: "/invitation-accept/abc",
                });
            } finally {
                process.env.AUTH_MODE = originalAuthMode;
            }

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.core.auth.developmentLoginDisabled,
            );
            expect(redirectMock).not.toHaveBeenCalled();
            await expect(
                userTestingRepository.findByEmail(email),
            ).resolves.toBeNull();
        });

        it("rejects a password shorter than the minimum length", async () => {
            // Arrange
            signOut();

            // Act
            const result = await registerWithEmailAndPassword({
                email: "short-password@ncr.local",
                uniqueIdentificationNumber: "3333333333",
                password: "short",
                returnUrl: "/invitation-accept/abc",
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["password"]],
            });
        });
    });
});
