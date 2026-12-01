import "server-only";

import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import type { PublicContentItemListItem } from "./models";

export const publicContentReadOnlyRepository = {
    async findAll(): Promise<PublicContentItemListItem[]> {
        return getDatabaseClient().publicContentItem.findMany({
            select: {
                id: true,
                name: true,
                type: true,
                isPublic: true,
                externalUrl: true,
                folderId: true,
                fileEntryId: true,
                pageId: true,
            },
            orderBy: { name: "asc" },
        });
    },

    async findAllPublic(): Promise<PublicContentItemListItem[]> {
        return getDatabaseClient().publicContentItem.findMany({
            select: {
                id: true,
                name: true,
                type: true,
                isPublic: true,
                externalUrl: true,
                folderId: true,
                fileEntryId: true,
                pageId: true,
            },
            where: { isPublic: true },
            orderBy: { name: "asc" },
        });
    },

    async findById(
        publicContentItemId: string,
    ): Promise<PublicContentItemListItem | null> {
        return getDatabaseClient().publicContentItem.findUnique({
            select: {
                id: true,
                name: true,
                type: true,
                isPublic: true,
                externalUrl: true,
                folderId: true,
                fileEntryId: true,
                pageId: true,
            },
            where: { id: publicContentItemId },
        });
    },

    async getIsPublicByPageId(
        pageId: string,
    ): Promise<{ isPublic: boolean } | null> {
        return getDatabaseClient().publicContentItem.findUnique({
            select: {
                isPublic: true,
            },
            where: { pageId },
        });
    },

    async getNameById(publicContentItemId: string): Promise<{
        readonly name: string;
        readonly isPublic: boolean;
    } | null> {
        return getDatabaseClient().publicContentItem.findUnique({
            select: { name: true, isPublic: true },
            where: { id: publicContentItemId },
        });
    },

    async findReferencedFolderAndFileEntryIds({
        folderIds,
        fileEntryIds,
    }: {
        readonly folderIds: readonly string[];
        readonly fileEntryIds: readonly string[];
    }): Promise<{ folderIds: string[]; fileEntryIds: string[] }> {
        const rows = await getDatabaseClient().publicContentItem.findMany({
            select: { folderId: true, fileEntryId: true },
            where: {
                OR: [
                    ...(folderIds.length > 0
                        ? [{ folderId: { in: [...folderIds] } }]
                        : []),
                    ...(fileEntryIds.length > 0
                        ? [{ fileEntryId: { in: [...fileEntryIds] } }]
                        : []),
                ],
            },
        });

        return {
            folderIds: [
                ...new Set(
                    rows
                        .map((row) => row.folderId)
                        .filter((id): id is string => id !== null),
                ),
            ],
            fileEntryIds: [
                ...new Set(
                    rows
                        .map((row) => row.fileEntryId)
                        .filter((id): id is string => id !== null),
                ),
            ],
        };
    },
};
