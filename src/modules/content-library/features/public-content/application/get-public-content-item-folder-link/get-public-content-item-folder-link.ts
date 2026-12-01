import "server-only";

import { PublicContentItemType } from "../../domain/public-content-item-type";
import { publicContentReadOnlyRepository } from "../../infrastructure/public-content-read-only-repository";

export type PublicContentItemFolderLink = {
    readonly folderId: string;
    readonly isPublic: boolean;
};

export async function getPublicContentItemFolderLink(
    publicContentItemId: string,
): Promise<PublicContentItemFolderLink | null> {
    const item =
        await publicContentReadOnlyRepository.findById(publicContentItemId);

    if (
        item?.type !== PublicContentItemType.InternalFolderLink ||
        !item.folderId
    ) {
        return null;
    }

    return { folderId: item.folderId, isPublic: item.isPublic };
}
