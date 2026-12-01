import "server-only";

import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import type { FileEntryListItem, FolderListItem } from "./models";

export const fileManagementReadOnlyRepository = {
    async findAllFolders(): Promise<FolderListItem[]> {
        return getDatabaseClient().folder.findMany({
            select: {
                id: true,
                name: true,
                type: true,
                isPublic: true,
                parentFolderId: true,
            },
            orderBy: { name: "asc" },
        });
    },

    async findAllFileEntries(): Promise<FileEntryListItem[]> {
        return getDatabaseClient().fileEntry.findMany({
            select: {
                id: true,
                documentId: true,
                name: true,
                isPublic: true,
                parentFolderId: true,
            },
            orderBy: { createdAt: "asc" },
        });
    },

    async findFoldersByParentId(
        parentFolderId: string | null,
    ): Promise<FolderListItem[]> {
        return getDatabaseClient().folder.findMany({
            select: {
                id: true,
                name: true,
                type: true,
                isPublic: true,
                parentFolderId: true,
            },
            where: { parentFolderId },
            orderBy: { name: "asc" },
        });
    },

    async findFileEntriesByFolderId(
        folderId: string,
    ): Promise<FileEntryListItem[]> {
        return getDatabaseClient().fileEntry.findMany({
            select: {
                id: true,
                documentId: true,
                name: true,
                isPublic: true,
                parentFolderId: true,
            },
            where: { parentFolderId: folderId },
            orderBy: { createdAt: "asc" },
        });
    },

    async findFoldersByIds(
        folderIds: readonly string[],
    ): Promise<FolderListItem[]> {
        if (folderIds.length === 0) {
            return [];
        }

        return getDatabaseClient().folder.findMany({
            select: {
                id: true,
                name: true,
                type: true,
                isPublic: true,
                parentFolderId: true,
            },
            where: { id: { in: [...folderIds] } },
            orderBy: { name: "asc" },
        });
    },

    async findFoldersByParentIds(
        parentFolderIds: readonly string[],
        options?: { readonly isPublic?: boolean; readonly take?: number },
    ): Promise<FolderListItem[]> {
        if (parentFolderIds.length === 0) {
            return [];
        }

        return getDatabaseClient().folder.findMany({
            select: {
                id: true,
                name: true,
                type: true,
                isPublic: true,
                parentFolderId: true,
            },
            where: {
                parentFolderId: { in: [...parentFolderIds] },
                ...(options?.isPublic !== undefined
                    ? { isPublic: options.isPublic }
                    : {}),
            },
            orderBy: { name: "asc" },
            ...(options?.take !== undefined ? { take: options.take } : {}),
        });
    },

    async findFileEntriesByFolderIds(
        folderIds: readonly string[],
        options?: { readonly isPublic?: boolean; readonly take?: number },
    ): Promise<FileEntryListItem[]> {
        if (folderIds.length === 0) {
            return [];
        }

        return getDatabaseClient().fileEntry.findMany({
            select: {
                id: true,
                documentId: true,
                name: true,
                isPublic: true,
                parentFolderId: true,
            },
            where: {
                parentFolderId: { in: [...folderIds] },
                ...(options?.isPublic !== undefined
                    ? { isPublic: options.isPublic }
                    : {}),
            },
            orderBy: { createdAt: "asc" },
            ...(options?.take !== undefined ? { take: options.take } : {}),
        });
    },

    async findFolderIdsWithAccess(
        folderIds: readonly string[],
        organizationId: string,
    ): Promise<string[]> {
        if (folderIds.length === 0) {
            return [];
        }

        const accesses = await getDatabaseClient().folderAccess.findMany({
            select: { folderId: true },
            where: { folderId: { in: [...folderIds] }, organizationId },
        });

        return accesses.map((access) => access.folderId);
    },

    async findAccessesByFolderIds(
        folderIds: readonly string[],
    ): Promise<{ folderId: string; organizationId: string }[]> {
        if (folderIds.length === 0) {
            return [];
        }

        return getDatabaseClient().folderAccess.findMany({
            select: { folderId: true, organizationId: true },
            where: { folderId: { in: [...folderIds] } },
        });
    },
};
