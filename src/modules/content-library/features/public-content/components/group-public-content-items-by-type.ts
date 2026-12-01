import { PublicContentItemType } from "../domain/public-content-item-type";
import type { PublicContentItemListItem } from "../infrastructure/models";

export interface PublicContentItemsByType {
    readonly internalLinks: readonly PublicContentItemListItem[];
    readonly pages: readonly PublicContentItemListItem[];
    readonly referencePages: readonly PublicContentItemListItem[];
    readonly externalLinks: readonly PublicContentItemListItem[];
}

export function groupPublicContentItemsByType(
    items: readonly PublicContentItemListItem[],
): PublicContentItemsByType {
    return {
        internalLinks: items.filter(
            (item) =>
                item.type === PublicContentItemType.InternalFolderLink ||
                item.type === PublicContentItemType.InternalFileLink,
        ),
        pages: items.filter((item) => item.type === PublicContentItemType.Page),
        referencePages: items.filter(
            (item) => item.type === PublicContentItemType.ReferencePage,
        ),
        externalLinks: items.filter(
            (item) => item.type === PublicContentItemType.ExternalLink,
        ),
    };
}
