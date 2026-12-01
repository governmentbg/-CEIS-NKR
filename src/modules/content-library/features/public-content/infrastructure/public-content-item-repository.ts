import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { PublicContentItem } from "../domain/public-content-item";

export const publicContentItemRepository = {
    async create(publicContentItem: PublicContentItem): Promise<void> {
        await getDatabaseClient().publicContentItem.create({
            data: {
                id: publicContentItem.id,
                type: publicContentItem.type,
                name: publicContentItem.name,
                isPublic: publicContentItem.isPublic,
                externalUrl: publicContentItem.externalUrl,
                folderId: publicContentItem.folderId,
                fileEntryId: publicContentItem.fileEntryId,
                pageId: publicContentItem.pageId,
            } satisfies OmitAuditFields<Prisma.PublicContentItemUncheckedCreateInput> as Prisma.PublicContentItemUncheckedCreateInput,
        });
    },

    async update(publicContentItem: PublicContentItem): Promise<void> {
        await getDatabaseClient().publicContentItem.update({
            data: {
                type: publicContentItem.type,
                name: publicContentItem.name,
                isPublic: publicContentItem.isPublic,
                externalUrl: publicContentItem.externalUrl,
                folderId: publicContentItem.folderId,
                fileEntryId: publicContentItem.fileEntryId,
            },
            where: { id: publicContentItem.id },
        });
    },

    async findById(
        publicContentItemId: string,
    ): Promise<PublicContentItem | null> {
        const row = await getDatabaseClient().publicContentItem.findUnique({
            where: { id: publicContentItemId },
        });

        return row ? new PublicContentItem(row) : null;
    },

    async delete(publicContentItemId: string): Promise<void> {
        await getDatabaseClient().publicContentItem.delete({
            where: { id: publicContentItemId },
        });
    },
};
