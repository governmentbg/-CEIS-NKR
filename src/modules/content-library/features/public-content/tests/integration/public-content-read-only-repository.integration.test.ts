import { describe, expect, it } from "vitest";

import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { publicContentReadOnlyRepository } from "../../infrastructure/public-content-read-only-repository";
import { createExternalLinkPublicContentItem } from "./public-content-item-initial-data-factory";

describe("publicContentReadOnlyRepository.findAllPublic", () => {
    describe("success", () => {
        it("excludes a hidden item while returning a public one", async () => {
            // Arrange
            const publicItem = await createExternalLinkPublicContentItem({
                name: uniqueName("Public External Link"),
                externalUrl: "https://example.com",
                isPublic: true,
            });
            const hiddenItem = await createExternalLinkPublicContentItem({
                name: uniqueName("Hidden External Link"),
                externalUrl: "https://example.com",
                isPublic: false,
            });

            // Act
            const items = await publicContentReadOnlyRepository.findAllPublic();

            // Assert
            const ids = items.map((item) => item.id);
            expect(ids).toContain(publicItem.id);
            expect(ids).not.toContain(hiddenItem.id);
        });
    });
});
