import "server-only";

import { getFolder, getPublicFolderChildren } from "../../../file-management";
import { PublicContentItemType } from "../../domain/public-content-item-type";
import { publicContentReadOnlyRepository } from "../../infrastructure/public-content-read-only-repository";
import { loadPublicFolderChainToRoot } from "../load-public-folder-chain-to-root/load-public-folder-chain-to-root";

export interface PublicContentFolderPreviewItem {
    readonly id: string;
    readonly name: string;
}

export interface PublicContentFolderPreviewFile
    extends PublicContentFolderPreviewItem {
    readonly documentId: string;
}

export interface GetPublicContentFolderPreviewResult {
    readonly rootFolderIsPublic: boolean;
    readonly currentFolder: PublicContentFolderPreviewItem | null;
    readonly path: readonly PublicContentFolderPreviewItem[];
    readonly folders: readonly PublicContentFolderPreviewItem[];
    readonly files: readonly PublicContentFolderPreviewFile[];
}

export async function getPublicContentFolderPreview(input: {
    readonly publicContentItemId: string;
    readonly folderId: string | null;
}): Promise<GetPublicContentFolderPreviewResult | null> {
    const item = await publicContentReadOnlyRepository.findById(
        input.publicContentItemId,
    );

    if (
        item?.type !== PublicContentItemType.InternalFolderLink ||
        !item.folderId
    ) {
        return null;
    }

    if (input.folderId === null) {
        const rootFolder = await getFolder(item.folderId);
        if (!rootFolder) {
            return null;
        }

        return {
            rootFolderIsPublic: rootFolder.isPublic,
            currentFolder: null,
            path: [],
            folders: rootFolder.isPublic
                ? [{ id: rootFolder.id, name: rootFolder.name }]
                : [],
            files: [],
        };
    }

    const rootFolderId = item.folderId;
    const targetFolderId = input.folderId;

    const chain = await loadPublicFolderChainToRoot(
        targetFolderId,
        rootFolderId,
    );
    if (!chain) {
        return null;
    }

    const [currentFolder, ...ancestors] = chain;
    if (!currentFolder) {
        return null;
    }
    const rootFolderIsPublic = chain[chain.length - 1]?.isPublic ?? false;

    const children = await getPublicFolderChildren(targetFolderId);

    return {
        rootFolderIsPublic,
        currentFolder,
        path: ancestors.toReversed(),
        folders: children.folders,
        files: children.files,
    };
}
