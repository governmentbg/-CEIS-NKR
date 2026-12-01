import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization-client";
import { failureKind } from "@/building-blocks/domain/result";
import {
    answerKey,
    type PublicationFormValidationReport,
} from "@/building-blocks/publication-forms-shared/domain";
import { toValidationFormError } from "../../validation-form-error";

function report(
    issues: PublicationFormValidationReport["issues"],
): PublicationFormValidationReport {
    return {
        passed: issues.length === 0,
        issues,
        checkedAt: "2026-03-19T09:00:00.000Z",
    };
}

describe("toValidationFormError", () => {
    describe("success", () => {
        it("maps each node-level issue to a path and keeps its message keyword", () => {
            // Arrange
            const messageKey = "publicationForm.field.required";
            const nodeKey = answerKey("section-1.field-1");
            const publicationReport = report([
                {
                    ruleId: "required",
                    nodeKey,
                    severity: "error",
                    messageKey,
                    rawMessage: "ignored",
                },
            ]);

            // Act
            const error = toValidationFormError(publicationReport);

            // Assert
            expect(error).toEqual({
                kind: failureKind.validation,
                messageKeyword: str.procedures.publication.invalid,
                issues: [{ path: [nodeKey], messageKeyword: messageKey }],
            });
        });

        it("falls back to the raw message with pipes shown as slashes when an issue has no message key", () => {
            // Arrange
            const nodeKey = answerKey("section-1.field-2");
            const rawMessage = "Value | must be positive";
            const publicationReport = report([
                {
                    ruleId: "positive",
                    nodeKey,
                    severity: "error",
                    rawMessage,
                },
            ]);

            // Act
            const error = toValidationFormError(publicationReport);

            // Assert
            expect(error?.issues).toEqual([
                {
                    path: [nodeKey],
                    messageKeyword: "Value / must be positive",
                },
            ]);
        });

        it("ignores issues that are not attached to a node", () => {
            // Arrange
            const publicationReport = report([
                {
                    ruleId: "form-level",
                    nodeKey: undefined,
                    severity: "error",
                    rawMessage: "general",
                } as unknown as PublicationFormValidationReport["issues"][number],
            ]);

            // Act
            const error = toValidationFormError(publicationReport);

            // Assert
            expect(error).toBeNull();
        });
    });
});
