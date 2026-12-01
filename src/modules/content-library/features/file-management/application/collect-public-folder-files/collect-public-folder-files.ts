import "server-only";

import {
    documentService,
    type ZipDownloadEntry,
} from "@/building-blocks/document";
import { FolderDownloadLimitExceededError } from "../../domain/folder-download-limit-error";
import { fileManagementReadOnlyRepository } from "../../infrastructure/file-management-read-only-repository";

export const MaxPublicFolderDownloadEntries = 5000;
export const MaxPublicFolderDownloadTotalBytes = 1_073_741_824;

export async function collectPublicFolderFiles(
    rootFolderId: string,
): Promise<ZipDownloadEntry[]> {
    const entries: ZipDownloadEntry[] = [];
    let currentLevelFolderIds = [rootFolderId];
    let pathByFolderId = new Map<string, string>([[rootFolderId, ""]]);
    let totalBytes = 0;

    while (currentLevelFolderIds.length > 0) {
        const remainingEntriesBudget =
            MaxPublicFolderDownloadEntries - entries.length + 1;
        const [publicChildFolders, publicFileEntries] = await Promise.all([
            fileManagementReadOnlyRepository.findFoldersByParentIds(
                currentLevelFolderIds,
                { isPublic: true, take: remainingEntriesBudget },
            ),
            fileManagementReadOnlyRepository.findFileEntriesByFolderIds(
                currentLevelFolderIds,
                { isPublic: true, take: remainingEntriesBudget },
            ),
        ]);

        if (
            entries.length +
                publicChildFolders.length +
                publicFileEntries.length >
            MaxPublicFolderDownloadEntries
        ) {
            throw new FolderDownloadLimitExceededError(
                `Folder download exceeds the maximum of ${MaxPublicFolderDownloadEntries} entries`,
            );
        }

        const sizeByDocumentId = await documentService.findSizesByIds(
            publicFileEntries.map((file) => file.documentId),
        );
        totalBytes += publicFileEntries.reduce(
            (sum, file) => sum + (sizeByDocumentId.get(file.documentId) ?? 0),
            0,
        );
        if (totalBytes > MaxPublicFolderDownloadTotalBytes) {
            throw new FolderDownloadLimitExceededError(
                `Folder download exceeds the maximum of ${MaxPublicFolderDownloadTotalBytes} bytes`,
            );
        }

        for (const file of publicFileEntries) {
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
        for (const folder of publicChildFolders) {
            const parentPath = folder.parentFolderId
                ? (pathByFolderId.get(folder.parentFolderId) ?? "")
                : "";
            const folderPath = parentPath
                ? `${parentPath}/${folder.name}`
                : folder.name;
            nextPathByFolderId.set(folder.id, folderPath);
            entries.push({ type: "directory", relativePath: folderPath });
        }

        currentLevelFolderIds = publicChildFolders.map((folder) => folder.id);
        pathByFolderId = nextPathByFolderId;
    }

    return entries;
}
