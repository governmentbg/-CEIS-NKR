import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../translator", () => ({
    getTranslator: vi.fn(),
}));

import { str } from "../../keywords";
import {
    buildEntityPageMetadata,
    buildPageMetadata,
} from "../../page-metadata";
import { getTranslator } from "../../translator";

const getTranslatorMock = vi.mocked(getTranslator);
const translationPrefix = "translated:";

beforeEach(() => {
    vi.clearAllMocks();
    getTranslatorMock.mockResolvedValue((key) => `${translationPrefix}${key}`);
});

describe("buildPageMetadata", () => {
    describe("success", () => {
        it("titles the page with the translated keyword", async () => {
            // Arrange
            const titleKeyword = str.core.workspaceTitle;

            // Act
            const result = await buildPageMetadata(titleKeyword);

            // Assert
            expect(result).toEqual({
                title: `${translationPrefix}${titleKeyword}`,
            });
        });
    });
});

describe("buildEntityPageMetadata", () => {
    describe("success", () => {
        it("titles the page with the entity value without translating", async () => {
            // Arrange
            const title = "КС-2026-00042";

            // Act
            const result = await buildEntityPageMetadata(
                title,
                str.core.workspaceTitle,
            );

            // Assert
            expect(result).toEqual({ title });
            expect(getTranslatorMock).not.toHaveBeenCalled();
        });

        it("titles the page with the translated fallback keyword when the entity has no value", async () => {
            // Arrange
            const fallbackKeyword = str.core.workspaceTitle;

            // Act
            const result = await buildEntityPageMetadata(null, fallbackKeyword);

            // Assert
            expect(result).toEqual({
                title: `${translationPrefix}${fallbackKeyword}`,
            });
        });
    });
});
