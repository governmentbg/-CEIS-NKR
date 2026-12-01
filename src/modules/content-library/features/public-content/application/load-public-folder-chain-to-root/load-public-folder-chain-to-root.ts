import "server-only";

import { getFolder } from "../../../file-management";

export interface PublicFolderChainLink {
    readonly id: string;
    readonly name: string;
    readonly parentFolderId: string | null;
    readonly isPublic: boolean;
}

export async function loadPublicFolderChainToRoot(
    targetFolderId: string,
    rootFolderId: string,
): Promise<readonly PublicFolderChainLink[] | null> {
    const chain: PublicFolderChainLink[] = [];
    const visitedFolderIds = new Set<string>();
    let currentId: string | null = targetFolderId;

    while (currentId) {
        if (visitedFolderIds.has(currentId)) {
            return null;
        }
        visitedFolderIds.add(currentId);

        const folder = await getFolder(currentId);
        if (!folder) {
            return null;
        }
        if (!folder.isPublic) {
            return null;
        }

        chain.push({
            id: folder.id,
            name: folder.name,
            parentFolderId: folder.parentFolderId,
            isPublic: folder.isPublic,
        });

        if (folder.id === rootFolderId) {
            return chain;
        }
        currentId = folder.parentFolderId;
    }

    return null;
}
