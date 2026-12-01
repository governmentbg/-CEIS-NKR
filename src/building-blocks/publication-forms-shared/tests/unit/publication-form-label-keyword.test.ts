import { describe, expect, it } from "vitest";

import { publicationFormLabelKeyword } from "../../domain";

describe("publicationFormLabelKeyword", () => {
    describe("success", () => {
        it("prefixes a field id verbatim", () => {
            // Arrange
            const fieldId = "BT-500-Organization-Company";

            // Act
            const keyword = publicationFormLabelKeyword(fieldId);

            // Assert
            expect(keyword).toBe(
                "str_publication_form_BT-500-Organization-Company",
            );
        });

        it("preserves parentheses and case from the SDK id", () => {
            // Arrange
            const parenthesisedFieldId = "BT-01(c)-Procedure";

            // Act
            const keyword = publicationFormLabelKeyword(parenthesisedFieldId);

            // Assert
            expect(keyword).toBe("str_publication_form_BT-01(c)-Procedure");
        });

        it("prefixes a group id the same way as a field id", () => {
            // Arrange
            const groupId = "GR-Procedure";

            // Act
            const keyword = publicationFormLabelKeyword(groupId);

            // Assert
            expect(keyword).toBe("str_publication_form_GR-Procedure");
        });
    });
});
