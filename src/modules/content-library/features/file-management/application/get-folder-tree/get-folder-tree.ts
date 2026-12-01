import "server-only";

import type { FolderType } from "../../domain/folder-type";
import { fileManagementReadOnlyRepository } from "../../infrastructure/file-management-read-only-repository";
import type {
    FileEntryListItem,
    FolderListItem,
} from "../../infrastructure/models";

export interface FolderTreeFileItem {
    readonly id: string;
    readonly name: string;
    readonly isPublic: boolean;
}

export interface FolderTreeNode {
    readonly id: string;
    readonly name: string;
    readonly type: FolderType;
    readonly isPublic: boolean;
    readonly children: readonly FolderTreeNode[];
    readonly files: readonly FolderTreeFileItem[];
}

export interface GetFolderTreeResult {
    readonly folders: readonly FolderTreeNode[];
}

export async function getFolderTree(): Promise<GetFolderTreeResult> {
    const [folders, files] = await Promise.all([
        fileManagementReadOnlyRepository.findAllFolders(),
        fileManagementReadOnlyRepository.findAllFileEntries(),
    ]);

    return { folders: buildFolderTree(folders, files) };
}

function buildFolderTree(
    folders: readonly FolderListItem[],
    files: readonly FileEntryListItem[],
): FolderTreeNode[] {
    const foldersByParentId = groupBy(
        folders,
        (folder) => folder.parentFolderId,
    );
    const filesByParentId = groupBy(files, (file) => file.parentFolderId);

    function buildNodes(parentFolderId: string | null): FolderTreeNode[] {
        return (foldersByParentId.get(parentFolderId) ?? []).map((folder) => ({
            id: folder.id,
            name: folder.name,
            type: folder.type,
            isPublic: folder.isPublic,
            children: buildNodes(folder.id),
            files: (filesByParentId.get(folder.id) ?? []).map((file) => ({
                id: file.id,
                name: file.name,
                isPublic: file.isPublic,
            })),
        }));
    }

    return buildNodes(null);
}

function groupBy<T>(
    items: readonly T[],
    getKey: (item: T) => string | null,
): Map<string | null, T[]> {
    const grouped = new Map<string | null, T[]>();
    for (const item of items) {
        const key = getKey(item);
        const existing = grouped.get(key);
        if (existing) {
            existing.push(item);
        } else {
            grouped.set(key, [item]);
        }
    }
    return grouped;
}
