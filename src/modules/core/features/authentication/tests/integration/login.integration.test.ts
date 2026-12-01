import { beforeEach, describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { redirectMock } from "@/tests/integration/module-test-doubles";
import { signOut } from "@/tests/integration/test-auth";
import { userTestingRepository } from "../../../user/tests/integration/user-testing-repository";
import { loginWithEmailAndPassword } from "../../application/login.action";
import { registerWithEmailAndPassword } from "../../application/register.action";
import { authenticationTestingRepository } from "./authentication-testing-repository";

beforeEach(() => {
    redirectMock.mockClear();
});

describe("loginWithEmailAndPassword", () => {
    describe("success", () => {
        it("signs in a registered user and redirects to the return url", async () => {
            // Arrange
            const email = "login-success@ncr.local";
            const password = "password123";
            const returnUrl = "/admin";
            signOut();
            await registerWithEmailAndPassword({
                email,
                uniqueIdentificationNumber: "4444444444",
                password,
                returnUrl: "/invitation-accept/abc",
            });
            signOut();
            const user = await userTestingRepository.findByEmail(email);
            if (!user) {
                throw new Error(`Expected registered user ${email} to exist`);
            }
            const sessionsBeforeLogin =
                await authenticationTestingRepository.countSessions(user.id);

            // Act
            await loginWithEmailAndPassword({ email, password, returnUrl });

            // Assert
            expect(redirectMock).toHaveBeenLastCalledWith(returnUrl);
            const sessionsAfterLogin =
                await authenticationTestingRepository.countSessions(user.id);
            expect(sessionsAfterLogin).toBe(sessionsBeforeLogin + 1);
        });
    });

    describe("failure", () => {
        it("rejects unknown credentials with a generic message", async () => {
            // Arrange
            signOut();

            // Act
            const result = await loginWithEmailAndPassword({
                email: "unknown@ncr.local",
                password: "password123",
                returnUrl: "/",
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.core.auth.invalidCredentials,
            );
        });

        it("rejects a password shorter than the minimum length", async () => {
            // Arrange
            signOut();

            // Act
            const result = await loginWithEmailAndPassword({
                email: "login-short@ncr.local",
                password: "short",
                returnUrl: "/",
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["password"]],
            });
        });
    });
});
