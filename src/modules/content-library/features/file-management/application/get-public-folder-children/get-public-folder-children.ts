import "server-only";

import { fileManagementReadOnlyRepository } from "../../infrastructure/file-management-read-only-repository";

export interface PublicFolderChildItem {
    readonly id: string;
    readonly name: string;
}

export interface PublicFolderChildFile extends PublicFolderChildItem {
    readonly documentId: string;
}

export interface GetPublicFolderChildrenResult {
    readonly folders: readonly PublicFolderChildItem[];
    readonly files: readonly PublicFolderChildFile[];
}

export async function getPublicFolderChildren(
    folderId: string,
): Promise<GetPublicFolderChildrenResult> {
    const [folders, files] = await Promise.all([
        fileManagementReadOnlyRepository.findFoldersByParentId(folderId),
        fileManagementReadOnlyRepository.findFileEntriesByFolderId(folderId),
    ]);

    return {
        folders: folders
            .filter((folder) => folder.isPublic)
            .map((folder) => ({ id: folder.id, name: folder.name })),
        files: files
            .filter((file) => file.isPublic)
            .map((file) => ({
                id: file.id,
                name: file.name,
                documentId: file.documentId,
            })),
    };
}
