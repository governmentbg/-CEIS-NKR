import "server-only";

// Imported by file path rather than the public-content barrel: that feature
// already imports file-management's index, so routing this through
// public-content's index would make the feature dependency graph cyclic.
import { findPublicContentReferencedIds } from "../../../public-content/application/find-public-content-referenced-ids/find-public-content-referenced-ids";
import { fileManagementReadOnlyRepository } from "../../infrastructure/file-management-read-only-repository";

export type FolderDeletePreview = {
    readonly folderCount: number;
    readonly fileCount: number;
    readonly isReferencedByPublicContent: boolean;
};

export async function getFolderDeletePreview(
    folderId: string,
): Promise<FolderDeletePreview> {
    let folderCount = 0;
    let fileCount = 0;
    const folderIds = [folderId];
    const fileEntryIds: string[] = [];
    let currentLevelIds = [folderId];

    while (currentLevelIds.length > 0) {
        const [childFolders, fileEntries] = await Promise.all([
            fileManagementReadOnlyRepository.findFoldersByParentIds(
                currentLevelIds,
            ),
            fileManagementReadOnlyRepository.findFileEntriesByFolderIds(
                currentLevelIds,
            ),
        ]);

        fileCount += fileEntries.length;
        fileEntryIds.push(...fileEntries.map((entry) => entry.id));
        currentLevelIds = childFolders.map((childFolder) => childFolder.id);
        folderIds.push(...currentLevelIds);
        folderCount += currentLevelIds.length;
    }

    const referenced = await findPublicContentReferencedIds({
        folderIds,
        fileEntryIds,
    });

    return {
        folderCount,
        fileCount,
        isReferencedByPublicContent:
            referenced.folderIds.length > 0 ||
            referenced.fileEntryIds.length > 0,
    };
}
