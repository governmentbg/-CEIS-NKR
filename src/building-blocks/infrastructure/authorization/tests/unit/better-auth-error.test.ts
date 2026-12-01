import { describe, expect, it } from "vitest";

import {
    getBetterAuthErrorCode,
    getBetterAuthErrorStatus,
    isNotOrganizationMemberError,
} from "../../better-auth-error";

const notOrganizationMemberIdentifiers = [
    "USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION",
    "USER_IS_NOT_A_MEMBER_OF_THIS_ORGANIZATION",
    "User is not a member of the organization",
    "User is not a member of this organization",
];

const nonObjectInputs = [
    ["null", null],
    ["undefined", undefined],
    ["a string", "USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION"],
    ["a number", 403],
    ["a boolean", false],
] as const;

describe("getBetterAuthErrorStatus", () => {
    describe("success", () => {
        it("returns the status of an error carrying status", () => {
            // Arrange
            const status = 403;

            // Act
            const result = getBetterAuthErrorStatus({ status });

            // Assert
            expect(result).toBe(status);
        });

        it("returns the status code of an error carrying statusCode", () => {
            // Arrange
            const statusCode = 401;

            // Act
            const result = getBetterAuthErrorStatus({ statusCode });

            // Assert
            expect(result).toBe(statusCode);
        });

        it("returns null for a non-numeric status", () => {
            // Arrange
            const error = { status: "403" };

            // Act
            const result = getBetterAuthErrorStatus(error);

            // Assert
            expect(result).toBeNull();
        });

        it.each(nonObjectInputs)("returns null for %s", (_label, error) => {
            // Arrange
            const input = error;

            // Act
            const result = getBetterAuthErrorStatus(input);

            // Assert
            expect(result).toBeNull();
        });
    });
});

describe("getBetterAuthErrorCode", () => {
    describe("success", () => {
        it("returns the code nested in the body", () => {
            // Arrange
            const code = "USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION";

            // Act
            const result = getBetterAuthErrorCode({ body: { code } });

            // Assert
            expect(result).toBe(code);
        });

        it("returns the message nested in the body when the body carries no code", () => {
            // Arrange
            const message = "User is not a member of the organization";

            // Act
            const result = getBetterAuthErrorCode({ body: { message } });

            // Assert
            expect(result).toBe(message);
        });

        it("prefers the nested body code over the direct code", () => {
            // Arrange
            const nestedCode = "USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION";
            const directCode = "FAILED_TO_CREATE_USER";

            // Act
            const result = getBetterAuthErrorCode({
                body: { code: nestedCode },
                code: directCode,
            });

            // Assert
            expect(result).toBe(nestedCode);
        });

        it("returns the direct code", () => {
            // Arrange
            const code = "USER_IS_NOT_A_MEMBER_OF_THIS_ORGANIZATION";

            // Act
            const result = getBetterAuthErrorCode({ code });

            // Assert
            expect(result).toBe(code);
        });

        it("returns the direct message when the error carries no code", () => {
            // Arrange
            const message = "User is not a member of this organization";

            // Act
            const result = getBetterAuthErrorCode(new Error(message));

            // Assert
            expect(result).toBe(message);
        });

        it("falls back to the direct value when the body carries no string code or message", () => {
            // Arrange
            const code = "USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION";

            // Act
            const result = getBetterAuthErrorCode({ body: { code: 42 }, code });

            // Assert
            expect(result).toBe(code);
        });

        it("returns null for an error carrying no code or message", () => {
            // Arrange
            const error = { status: 403 };

            // Act
            const result = getBetterAuthErrorCode(error);

            // Assert
            expect(result).toBeNull();
        });

        it.each(nonObjectInputs)("returns null for %s", (_label, error) => {
            // Arrange
            const input = error;

            // Act
            const result = getBetterAuthErrorCode(input);

            // Assert
            expect(result).toBeNull();
        });
    });
});

describe("isNotOrganizationMemberError", () => {
    describe("success", () => {
        it.each(notOrganizationMemberIdentifiers)(
            "returns true for %s nested in the body",
            (identifier) => {
                // Arrange
                const error = { body: { code: identifier } };

                // Act
                const result = isNotOrganizationMemberError(error);

                // Assert
                expect(result).toBe(true);
            },
        );

        it.each(notOrganizationMemberIdentifiers)(
            "returns true for %s carried directly",
            (identifier) => {
                // Arrange
                const error = { code: identifier };

                // Act
                const result = isNotOrganizationMemberError(error);

                // Assert
                expect(result).toBe(true);
            },
        );

        it("returns false for an unrelated Better Auth error", () => {
            // Arrange
            const error = { body: { code: "FAILED_TO_CREATE_USER" } };

            // Act
            const result = isNotOrganizationMemberError(error);

            // Assert
            expect(result).toBe(false);
        });

        it("returns false for an identifier that only contains a membership code", () => {
            // Arrange
            const error = {
                code: "USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION_ANYMORE",
            };

            // Act
            const result = isNotOrganizationMemberError(error);

            // Assert
            expect(result).toBe(false);
        });

        it.each(nonObjectInputs)("returns false for %s", (_label, error) => {
            // Arrange
            const input = error;

            // Act
            const result = isNotOrganizationMemberError(input);

            // Assert
            expect(result).toBe(false);
        });
    });
});
