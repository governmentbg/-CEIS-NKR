import { describe, expect, it } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { groupPublicContentItemsByType } from "../../components/group-public-content-items-by-type";
import { PublicContentItemType } from "../../domain/public-content-item-type";
import type { PublicContentItemListItem } from "../../infrastructure/models";

function buildItem(type: string): PublicContentItemListItem {
    return {
        id: createUuid(),
        type,
        name: `${type} item`,
    } as PublicContentItemListItem;
}

describe("groupPublicContentItemsByType", () => {
    describe("success", () => {
        it("groups each item type into its own section", () => {
            // Arrange
            const folderLink = buildItem(
                PublicContentItemType.InternalFolderLink,
            );
            const fileLink = buildItem(PublicContentItemType.InternalFileLink);
            const page = buildItem(PublicContentItemType.Page);
            const referencePage = buildItem(
                PublicContentItemType.ReferencePage,
            );
            const externalLink = buildItem(PublicContentItemType.ExternalLink);
            const items = [
                folderLink,
                fileLink,
                page,
                referencePage,
                externalLink,
            ];

            // Act
            const grouped = groupPublicContentItemsByType(items);

            // Assert
            expect(grouped.internalLinks).toEqual([folderLink, fileLink]);
            expect(grouped.pages).toEqual([page]);
            expect(grouped.referencePages).toEqual([referencePage]);
            expect(grouped.externalLinks).toEqual([externalLink]);
        });
    });
});
