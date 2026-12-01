import { describe, expect, it } from "vitest";

import {
    isPageBackedPublicContentItemType,
    PublicContentItemType,
} from "../../domain/public-content-item-type";

describe("isPageBackedPublicContentItemType", () => {
    describe("success", () => {
        it("accepts only page-backed types as page-backed", () => {
            // Arrange
            const pageBackedTypes = [
                PublicContentItemType.Page,
                PublicContentItemType.ReferencePage,
            ];

            // Act
            const pageBacked = Object.values(PublicContentItemType).filter(
                isPageBackedPublicContentItemType,
            );

            // Assert
            expect(pageBacked).toEqual(pageBackedTypes);
        });
    });
});
