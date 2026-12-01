import { describe, expect, it } from "vitest";

import { authorizationRoleNames } from "../../../../infrastructure/authorization";
import { str } from "../../../localization";
import {
    emailSchema,
    formStringSchema,
    maxLengthStringSchema,
    optionalPhoneSchema,
    requiredStringSchema,
    rolesSchema,
    uuIdSchema,
} from "../../validation-schemas";

const validUuidV7 = "0190b6e5-7c2a-7b3e-9c4d-1a2b3c4d5e6f";

describe("uuIdSchema", () => {
    describe("success", () => {
        it("accepts a valid v7 uuid", () => {
            // Arrange
            const input = validUuidV7;

            // Act
            const result = uuIdSchema.safeParse(input);

            // Assert
            expect(result.success).toBe(true);
            expect(result.data).toBe(input);
        });
    });

    describe("failure", () => {
        it("rejects a non-uuid string with the invalid-uuid keyword", () => {
            // Arrange
            const input = "not-a-uuid";

            // Act
            const result = uuIdSchema.safeParse(input);

            // Assert
            expect(result.success).toBe(false);
            expect(result.error?.issues[0]?.message).toBe(
                str.core.validation.invalidUuid,
            );
        });

        it("rejects a uuid of a different version", () => {
            // Arrange
            const uuidV4 = "0190b6e5-7c2a-4b3e-9c4d-1a2b3c4d5e6f";

            // Act
            const result = uuIdSchema.safeParse(uuidV4);

            // Assert
            expect(result.success).toBe(false);
        });
    });
});

describe("formStringSchema", () => {
    describe("success", () => {
        it("passes a string through unchanged", () => {
            // Arrange
            const input = "hello";

            // Act
            const result = formStringSchema.safeParse(input);

            // Assert
            expect(result.success).toBe(true);
            expect(result.data).toBe(input);
        });

        it("coerces a non-string value to an empty string", () => {
            // Arrange
            const input = undefined;

            // Act
            const result = formStringSchema.safeParse(input);

            // Assert
            expect(result.success).toBe(true);
            expect(result.data).toBe("");
        });
    });
});

describe("requiredStringSchema", () => {
    describe("success", () => {
        it("trims and returns a non-empty value", () => {
            // Arrange
            const input = "  marina  ";

            // Act
            const result = requiredStringSchema.safeParse(input);

            // Assert
            expect(result.success).toBe(true);
            expect(result.data).toBe(input.trim());
        });
    });

    describe("failure", () => {
        it("rejects a whitespace-only value with the required keyword", () => {
            // Arrange
            const input = "   ";

            // Act
            const result = requiredStringSchema.safeParse(input);

            // Assert
            expect(result.success).toBe(false);
            expect(result.error?.issues[0]?.message).toBe(
                str.core.validation.required,
            );
        });

        it("rejects a non-string value coerced to an empty string", () => {
            // Arrange
            const input = null;

            // Act
            const result = requiredStringSchema.safeParse(input);

            // Assert
            expect(result.success).toBe(false);
        });
    });
});

describe("maxLengthStringSchema", () => {
    const max = 5;

    describe("success", () => {
        it("accepts a value at the maximum length", () => {
            // Arrange
            const input = "x".repeat(max);

            // Act
            const result = maxLengthStringSchema(max).safeParse(input);

            // Assert
            expect(result.success).toBe(true);
            expect(result.data).toBe(input);
        });
    });

    describe("failure", () => {
        it("rejects a value over the maximum with the max-length keyword", () => {
            // Arrange
            const input = "x".repeat(max + 1);

            // Act
            const result = maxLengthStringSchema(max).safeParse(input);

            // Assert
            expect(result.success).toBe(false);
            expect(result.error?.issues[0]?.message).toBe(
                `${str.core.validation.maxLength}|max:${max}`,
            );
        });
    });
});

describe("optionalPhoneSchema", () => {
    describe("success", () => {
        it("trims and returns a valid phone number", () => {
            // Arrange
            const input = "  +1 (555) 123-4567  ";

            // Act
            const result = optionalPhoneSchema.safeParse(input);

            // Assert
            expect(result.success).toBe(true);
            expect(result.data).toBe(input.trim());
        });

        it("returns null for an empty string", () => {
            // Arrange
            const input = "";

            // Act
            const result = optionalPhoneSchema.safeParse(input);

            // Assert
            expect(result.success).toBe(true);
            expect(result.data).toBeNull();
        });

        it("returns null for a non-string value", () => {
            // Arrange
            const input = undefined;

            // Act
            const result = optionalPhoneSchema.safeParse(input);

            // Assert
            expect(result.success).toBe(true);
            expect(result.data).toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects a value that is not a valid phone number", () => {
            // Arrange
            const input = "abc123";

            // Act
            const result = optionalPhoneSchema.safeParse(input);

            // Assert
            expect(result.success).toBe(false);
            expect(result.error?.issues[0]?.message).toBe(
                str.core.validation.invalidPhone,
            );
        });

        it("rejects a value longer than 20 characters", () => {
            // Arrange
            const input = "1".repeat(21);

            // Act
            const result = optionalPhoneSchema.safeParse(input);

            // Assert
            expect(result.success).toBe(false);
            expect(result.error?.issues[0]?.message).toBe(
                `${str.core.validation.maxLength}|max:20`,
            );
        });
    });
});

describe("rolesSchema", () => {
    describe("success", () => {
        it("accepts an array of valid role names", () => {
            // Arrange
            const input = [
                authorizationRoleNames.systemGlobalAdministrator,
                authorizationRoleNames.organizationOfficer,
            ];

            // Act
            const result = rolesSchema.safeParse(input);

            // Assert
            expect(result.success).toBe(true);
            expect(result.data).toEqual(input);
        });
    });

    describe("failure", () => {
        it("rejects an empty array with the role-required keyword", () => {
            // Arrange
            const input: string[] = [];

            // Act
            const result = rolesSchema.safeParse(input);

            // Assert
            expect(result.success).toBe(false);
            expect(result.error?.issues[0]?.message).toBe(
                str.core.validation.roleRequired,
            );
        });

        it("rejects a non-string role entry with the invalid-role keyword", () => {
            // Arrange
            const input = [42];

            // Act
            const result = rolesSchema.safeParse(input);

            // Assert
            expect(result.success).toBe(false);
            expect(result.error?.issues[0]?.message).toBe(
                str.core.validation.invalidRole,
            );
        });

        it("rejects an unknown role name with the invalid-role keyword", () => {
            // Arrange
            const input = ["not-a-role"];

            // Act
            const result = rolesSchema.safeParse(input);

            // Assert
            expect(result.success).toBe(false);
            expect(result.error?.issues[0]?.message).toBe(
                str.core.validation.invalidRole,
            );
        });
    });
});

describe("emailSchema", () => {
    describe("success", () => {
        it("accepts a valid email when required", () => {
            // Arrange
            const input = "user@example.com";

            // Act
            const result = emailSchema(true).safeParse(input);

            // Assert
            expect(result.success).toBe(true);
            expect(result.data).toBe(input);
        });

        it("accepts a valid email when optional", () => {
            // Arrange
            const input = "user@example.com";

            // Act
            const result = emailSchema(false).safeParse(input);

            // Assert
            expect(result.success).toBe(true);
            expect(result.data).toBe(input);
        });

        it("returns null for an empty value when optional", () => {
            // Arrange
            const input = "";

            // Act
            const result = emailSchema(false).safeParse(input);

            // Assert
            expect(result.success).toBe(true);
            expect(result.data).toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects an empty value when required", () => {
            // Arrange
            const input = "";

            // Act
            const result = emailSchema(true).safeParse(input);

            // Assert
            expect(result.success).toBe(false);
            expect(result.error?.issues[0]?.message).toBe(
                str.core.validation.required,
            );
        });

        it("rejects a malformed email when required", () => {
            // Arrange
            const input = "not-an-email";

            // Act
            const result = emailSchema(true).safeParse(input);

            // Assert
            expect(result.success).toBe(false);
            expect(result.error?.issues[0]?.message).toBe(
                str.core.validation.invalidEmail,
            );
        });

        it("rejects a malformed email when optional", () => {
            // Arrange
            const input = "not-an-email";

            // Act
            const result = emailSchema(false).safeParse(input);

            // Assert
            expect(result.success).toBe(false);
            expect(result.error?.issues[0]?.message).toBe(
                str.core.validation.invalidEmail,
            );
        });
    });
});
