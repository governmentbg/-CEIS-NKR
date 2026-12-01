import { describe, expect, it } from "vitest";
import { expectFailureResult } from "@/tests/default-assertions";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "../../../../domain/result";
import { toFieldNameIssuePaths } from "../../to-field-name-issue-paths";

describe("toFieldNameIssuePaths", () => {
    describe("success", () => {
        it("returns a success result unchanged", () => {
            // Arrange
            const result: Result<string> = success("value");

            // Act
            const converted = toFieldNameIssuePaths(result);

            // Assert
            expect(converted).toBe(result);
        });
    });

    describe("failure", () => {
        it("joins each issue path into a dotted field name and keeps empty paths empty", () => {
            // Arrange
            const rowMessageKeyword = "error-required";
            const formMessageKeyword = "error-form";
            const result = failure({
                kind: failureKind.validation,
                messageKeyword: "error-validation",
                issues: [
                    {
                        path: ["entryConditions", 0, "conditionText"],
                        messageKeyword: rowMessageKeyword,
                    },
                    { path: [], messageKeyword: formMessageKeyword },
                ],
            });

            // Act
            const converted = toFieldNameIssuePaths(result);

            // Assert
            expectFailureResult(converted);
            expect(converted.error.issues).toEqual([
                {
                    path: ["entryConditions.0.conditionText"],
                    messageKeyword: rowMessageKeyword,
                },
                { path: [], messageKeyword: formMessageKeyword },
            ]);
        });

        it("keeps an error without issues as it is", () => {
            // Arrange
            const error = {
                kind: failureKind.state,
                messageKeyword: "error-state",
            };
            const result = failure(error);

            // Act
            const converted = toFieldNameIssuePaths(result);

            // Assert
            expectFailureResult(converted);
            expect(converted.error).toBe(error);
        });
    });
});
