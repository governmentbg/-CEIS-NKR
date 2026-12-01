import { describe, expect, it } from "vitest";
import { z } from "zod";

import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { failureKind } from "../../../../domain/result";
import { str } from "../../../localization";
import { validateInput } from "../../validate-input";

const schema = z.object({
    name: z.string().trim().min(1, { error: str.core.validation.required }),
    age: z.coerce.number().int(),
});

describe("validateInput", () => {
    describe("success", () => {
        it("returns the parsed and transformed output for valid input", () => {
            // Arrange
            const name = "  marina  ";
            const age = "42";

            // Act
            const result = validateInput({ schema, input: { name, age } });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({ name: name.trim(), age: 42 });
        });
    });

    describe("failure", () => {
        it("returns a validation failure with the default keyword and per-field issues", () => {
            // Arrange
            const input = { name: "", age: "not-a-number" };

            // Act
            const result = validateInput({ schema, input });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["name"], ["age"]],
            });
            expect(result.error.messageKeyword).toBe(
                str.core.validation.invalid,
            );
        });

        it("uses the provided message keyword for the failure", () => {
            // Arrange
            const messageKeyword = "str_custom_message";
            const input = { name: "", age: 1 };

            // Act
            const result = validateInput({ schema, input, messageKeyword });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(messageKeyword);
        });

        it("carries the schema's own message keyword on the failing issue", () => {
            // Arrange
            const input = { name: "", age: 1 };

            // Act
            const result = validateInput({ schema, input });

            // Assert
            expectFailureResult(result);
            const nameIssue = result.error.issues?.find(
                (issue) => issue.path[0] === "name",
            );
            expect(nameIssue?.messageKeyword).toBe(
                str.core.validation.required,
            );
        });

        it("keeps numeric array indexes in the issue path", () => {
            // Arrange
            const arraySchema = z.object({ tags: z.array(z.string()) });
            const input = { tags: ["valid", 7] };

            // Act
            const result = validateInput({ schema: arraySchema, input });

            // Assert
            expectFailureResult(result, { issuePaths: [["tags", 1]] });
        });
    });
});
