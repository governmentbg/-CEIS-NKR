import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { systemPageTypeKeywords } from "../../components/system-page-type-labels";
import { SystemPageType } from "../../domain/system-page-type";

describe("systemPageTypeKeywords", () => {
    describe("success", () => {
        it.each([
            [
                SystemPageType.AccessibilityPolicy,
                str.systemPages.types.accessibilityPolicy,
            ],
            [SystemPageType.PrivacyPolicy, str.systemPages.types.privacyPolicy],
            [SystemPageType.Feedback, str.systemPages.types.feedback],
            [SystemPageType.About, str.systemPages.types.about],
        ])("labels system page type %s with its keyword", (type, keyword) => {
            // Arrange
            const expectedKeyword = keyword;

            // Act
            const label = systemPageTypeKeywords[type];

            // Assert
            expect(label).toBe(expectedKeyword);
        });
    });
});
