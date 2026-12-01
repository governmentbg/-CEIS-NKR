import { describe, expect, it } from "vitest";

import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import {
    ContentPage,
    ContentPageHtmlMaxLength,
    type CreateContentPageInput,
} from "../../domain/content-page";

function buildCreateInput(
    overrides: Partial<CreateContentPageInput> = {},
): CreateContentPageInput {
    return {
        htmlContent: "<p>Hello</p>",
        ...overrides,
    };
}

function buildContentPage(): ContentPage {
    const result = ContentPage.create(buildCreateInput());
    if (!result.isSuccess) {
        throw new Error("Expected ContentPage.create to succeed in test setup");
    }
    return result.value;
}

describe("ContentPage.create", () => {
    describe("success", () => {
        it("trims the html content", () => {
            // Arrange
            const htmlContent = "<p>Hello</p>";
            const input = buildCreateInput({
                htmlContent: `  ${htmlContent}  `,
            });

            // Act
            const result = ContentPage.create(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.htmlContent).toBe(htmlContent);
        });

        it("accepts empty html content, for a freshly created draft page", () => {
            // Arrange
            const input = buildCreateInput({ htmlContent: "   " });

            // Act
            const result = ContentPage.create(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.htmlContent).toBe("");
        });
    });

    describe("failure", () => {
        it("rejects html content exceeding the maximum length", () => {
            // Arrange
            const input = buildCreateInput({
                htmlContent: "x".repeat(ContentPageHtmlMaxLength + 1),
            });

            // Act
            const result = ContentPage.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["htmlContent"]] });
        });
    });
});

describe("ContentPage.updateHtmlContent", () => {
    describe("success", () => {
        it("trims and updates the html content", () => {
            // Arrange
            const contentPage = buildContentPage();
            const newHtmlContent = "<p>Updated</p>";

            // Act
            const result = contentPage.updateHtmlContent(
                `  ${newHtmlContent}  `,
            );

            // Assert
            expectSuccessResult(result);
            expect(contentPage.htmlContent).toBe(newHtmlContent);
        });

        it("accepts empty html content, for a page with everything removed", () => {
            // Arrange
            const contentPage = buildContentPage();

            // Act
            const result = contentPage.updateHtmlContent("   ");

            // Assert
            expectSuccessResult(result);
            expect(contentPage.htmlContent).toBe("");
        });
    });

    describe("failure", () => {
        it("rejects html content exceeding the maximum length", () => {
            // Arrange
            const contentPage = buildContentPage();

            // Act
            const result = contentPage.updateHtmlContent(
                "x".repeat(ContentPageHtmlMaxLength + 1),
            );

            // Assert
            expectFailureResult(result, { issuePaths: [["htmlContent"]] });
        });
    });
});
