import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import {
    type CreateSystemPageInput,
    SystemPage,
    SystemPageHtmlContentMaxLength,
} from "../../domain/system-page";
import { SystemPageType } from "../../domain/system-page-type";

function buildCreateInput(
    overrides: Partial<CreateSystemPageInput> = {},
): CreateSystemPageInput {
    return {
        type: SystemPageType.PrivacyPolicy,
        htmlContent: "<p>Policy</p>",
        ...overrides,
    };
}

function buildSystemPage(): SystemPage {
    const result = SystemPage.create(buildCreateInput());
    if (!result.isSuccess) {
        throw new Error("Expected SystemPage.create to succeed in test setup");
    }
    return result.value;
}

describe("SystemPage.create", () => {
    describe("success", () => {
        it("assigns the type and trims the html content", () => {
            // Arrange
            const type = SystemPageType.Feedback;
            const htmlContent = "<p>Contact us</p>";
            const input = buildCreateInput({
                type,
                htmlContent: `  ${htmlContent}  `,
            });

            // Act
            const result = SystemPage.create(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.type).toBe(type);
            expect(result.value.htmlContent).toBe(htmlContent);
        });

        it("accepts empty html content, since only the update action requires content", () => {
            // Arrange
            const input = buildCreateInput({ htmlContent: "   " });

            // Act
            const result = SystemPage.create(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.htmlContent).toBe("");
        });
    });

    describe("failure", () => {
        it("rejects html content exceeding the maximum length", () => {
            // Arrange
            const input = buildCreateInput({
                htmlContent: "x".repeat(SystemPageHtmlContentMaxLength + 1),
            });

            // Act
            const result = SystemPage.create(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["htmlContent"]],
            });
        });
    });
});

describe("SystemPage.updateHtmlContent", () => {
    describe("success", () => {
        it("trims and updates the html content", () => {
            // Arrange
            const systemPage = buildSystemPage();
            const newHtmlContent = "<p>Updated policy</p>";

            // Act
            const result = systemPage.updateHtmlContent(
                `  ${newHtmlContent}  `,
            );

            // Assert
            expectSuccessResult(result);
            expect(systemPage.htmlContent).toBe(newHtmlContent);
        });

        it("accepts empty html content", () => {
            // Arrange
            const systemPage = buildSystemPage();

            // Act
            const result = systemPage.updateHtmlContent("   ");

            // Assert
            expectSuccessResult(result);
            expect(systemPage.htmlContent).toBe("");
        });

        it("accepts html content at exactly the maximum length", () => {
            // Arrange
            const systemPage = buildSystemPage();
            const htmlContent = "x".repeat(SystemPageHtmlContentMaxLength);

            // Act
            const result = systemPage.updateHtmlContent(htmlContent);

            // Assert
            expectSuccessResult(result);
            expect(systemPage.htmlContent).toBe(htmlContent);
        });
    });

    describe("failure", () => {
        it("rejects html content exceeding the maximum length, leaving the content unchanged", () => {
            // Arrange
            const systemPage = buildSystemPage();
            const originalHtmlContent = systemPage.htmlContent;

            // Act
            const result = systemPage.updateHtmlContent(
                "x".repeat(SystemPageHtmlContentMaxLength + 1),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["htmlContent"]],
            });
            expect(systemPage.htmlContent).toBe(originalHtmlContent);
        });
    });
});
