import type { PublicContentItemType } from "../domain/public-content-item-type";

export interface PublicContentItemListItem {
    readonly id: string;
    readonly name: string;
    readonly type: PublicContentItemType;
    readonly isPublic: boolean;
    readonly externalUrl: string | null;
    readonly folderId: string | null;
    readonly fileEntryId: string | null;
    readonly pageId: string | null;
}
