import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({
    toast: {
        error: vi.fn(),
    },
}));

import { toast } from "sonner";

import { failureKind, type ResultError } from "../../../../domain/result";
import type { Translator } from "../../../localization/translator-core";
import { formValidationService } from "../../form-error-service";

const toastError = vi.mocked(toast.error);
const t: Translator = (key) => `translated:${key}`;

beforeEach(() => {
    vi.clearAllMocks();
});

describe("formValidationService.getFieldValidationError", () => {
    describe("success", () => {
        it("returns the translated issue for the requested field", () => {
            // Arrange
            const field = "name";
            const messageKeyword = "error-required";
            const error: ResultError = {
                kind: failureKind.validation,
                messageKeyword: "error-validation",
                issues: [{ path: [field], messageKeyword }],
            };

            // Act
            const message = formValidationService.getFieldValidationError(
                error,
                field,
                t,
            );

            // Assert
            expect(message).toBe(`translated:${messageKeyword}`);
        });

        it("returns null when the error carries no issues", () => {
            // Arrange
            const error: ResultError = {
                kind: failureKind.state,
                messageKeyword: "error-state",
            };

            // Act
            const message = formValidationService.getFieldValidationError(
                error,
                "name",
                t,
            );

            // Assert
            expect(message).toBeNull();
        });
    });
});

describe("formValidationService.getResultErrorMessage", () => {
    describe("success", () => {
        it("returns the translated error message", () => {
            // Arrange
            const messageKeyword = "error-not-found";
            const error: ResultError = {
                kind: failureKind.notFound,
                messageKeyword,
            };

            // Act
            const message = formValidationService.getResultErrorMessage(
                error,
                t,
            );

            // Assert
            expect(message).toBe(`translated:${messageKeyword}`);
        });

        it("returns null without an error", () => {
            // Arrange
            const error = null;

            // Act
            const message = formValidationService.getResultErrorMessage(
                error,
                t,
            );

            // Assert
            expect(message).toBeNull();
        });
    });
});

describe("formValidationService.showToastError", () => {
    describe("success", () => {
        it("toasts the translated error message", () => {
            // Arrange
            const messageKeyword = "error-state";
            const error: ResultError = {
                kind: failureKind.state,
                messageKeyword,
                issues: [{ path: ["name"], messageKeyword: "error-required" }],
            };

            // Act
            formValidationService.showToastError(error, t);

            // Assert
            expect(toastError).toHaveBeenCalledWith(
                `translated:${messageKeyword}`,
            );
        });

        it("toasts an error without issues when only issue-free errors are shown", () => {
            // Arrange
            const messageKeyword = "error-state";
            const error: ResultError = {
                kind: failureKind.state,
                messageKeyword,
            };

            // Act
            formValidationService.showToastError(error, t, true);

            // Assert
            expect(toastError).toHaveBeenCalledWith(
                `translated:${messageKeyword}`,
            );
        });

        it("does not toast an error carrying validation issues when only issue-free errors are shown", () => {
            // Arrange
            const error: ResultError = {
                kind: failureKind.validation,
                messageKeyword: "error-validation",
                issues: [{ path: ["name"], messageKeyword: "error-required" }],
            };

            // Act
            formValidationService.showToastError(error, t, true);

            // Assert
            expect(toastError).not.toHaveBeenCalled();
        });

        it("does not toast without an error", () => {
            // Arrange
            const error = undefined;

            // Act
            formValidationService.showToastError(error, t);

            // Assert
            expect(toastError).not.toHaveBeenCalled();
        });
    });
});
