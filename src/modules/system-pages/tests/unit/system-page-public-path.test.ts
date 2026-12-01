import { describe, expect, it } from "vitest";

import { systemPagePublicPathByType } from "../../domain/system-page-public-path";
import { SystemPageType, systemPageTypes } from "../../domain/system-page-type";

describe("systemPagePublicPathByType", () => {
    describe("success", () => {
        it("maps each type to the path the public navigation links to", () => {
            // Arrange
            const expectedPaths = {
                [SystemPageType.AccessibilityPolicy]: "/accessibility",
                [SystemPageType.PrivacyPolicy]: "/privacy",
                [SystemPageType.Feedback]: "/feedback",
                [SystemPageType.About]: "/about",
            };

            // Act
            const paths = systemPagePublicPathByType;

            // Assert
            expect(paths).toStrictEqual(expectedPaths);
        });

        it("covers every system page type", () => {
            // Arrange
            const types = systemPageTypes;

            // Act
            const mappedTypes = Object.keys(systemPagePublicPathByType);

            // Assert
            expect(mappedTypes).toHaveLength(types.length);
            for (const type of types) {
                expect(systemPagePublicPathByType[type]).toBeDefined();
            }
        });
    });
});
