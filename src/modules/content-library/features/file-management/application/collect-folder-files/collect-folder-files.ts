import "server-only";

import {
    documentService,
    type ZipDownloadEntry,
} from "@/building-blocks/document";
import { FolderDownloadLimitExceededError } from "../../domain/folder-download-limit-error";
import { fileManagementReadOnlyRepository } from "../../infrastructure/file-management-read-only-repository";

export const MaxFolderDownloadEntries = 5000;
export const MaxFolderDownloadTotalBytes = 1_073_741_824;

export async function collectFolderFiles(
    rootFolderId: string,
): Promise<ZipDownloadEntry[]> {
    const entries: ZipDownloadEntry[] = [];
    let currentLevelFolderIds = [rootFolderId];
    let pathByFolderId = new Map<string, string>([[rootFolderId, ""]]);
    let totalBytes = 0;

    while (currentLevelFolderIds.length > 0) {
        const remainingEntriesBudget =
            MaxFolderDownloadEntries - entries.length + 1;
        const [childFolders, fileEntries] = await Promise.all([
            fileManagementReadOnlyRepository.findFoldersByParentIds(
                currentLevelFolderIds,
                { take: remainingEntriesBudget },
            ),
            fileManagementReadOnlyRepository.findFileEntriesByFolderIds(
                currentLevelFolderIds,
                { take: remainingEntriesBudget },
            ),
        ]);

        if (
            entries.length + childFolders.length + fileEntries.length >
            MaxFolderDownloadEntries
        ) {
            throw new FolderDownloadLimitExceededError(
                `Folder download exceeds the maximum of ${MaxFolderDownloadEntries} entries`,
            );
        }

        const sizeByDocumentId = await documentService.findSizesByIds(
            fileEntries.map((file) => file.documentId),
        );
        totalBytes += fileEntries.reduce(
            (sum, file) => sum + (sizeByDocumentId.get(file.documentId) ?? 0),
            0,
        );
        if (totalBytes > MaxFolderDownloadTotalBytes) {
            throw new FolderDownloadLimitExceededError(
                `Folder download exceeds the maximum of ${MaxFolderDownloadTotalBytes} bytes`,
            );
        }

        for (const file of fileEntries) {
            const parentPath = pathByFolderId.get(file.parentFolderId) ?? "";
            entries.push({
                type: "file",
                documentId: file.documentId,
                relativePath: parentPath
                    ? `${parentPath}/${file.name}`
                    : file.name,
            });
        }

        const nextPathByFolderId = new Map<string, string>();
        for (const folder of childFolders) {
            const parentPath = folder.parentFolderId
                ? (pathByFolderId.get(folder.parentFolderId) ?? "")
                : "";
            const folderPath = parentPath
                ? `${parentPath}/${folder.name}`
                : folder.name;
            nextPathByFolderId.set(folder.id, folderPath);
            entries.push({ type: "directory", relativePath: folderPath });
        }

        currentLevelFolderIds = childFolders.map((folder) => folder.id);
        pathByFolderId = nextPathByFolderId;
    }

    return entries;
}
