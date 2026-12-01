import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { FileEntry } from "../domain/file-entry";

export const fileEntryRepository = {
    async create(fileEntry: FileEntry): Promise<void> {
        await getDatabaseClient().fileEntry.create({
            data: {
                id: fileEntry.id,
                documentId: fileEntry.documentId,
                name: fileEntry.name,
                parentFolderId: fileEntry.parentFolderId,
                isPublic: fileEntry.isPublic,
            } satisfies OmitAuditFields<Prisma.FileEntryUncheckedCreateInput> as Prisma.FileEntryUncheckedCreateInput,
        });
    },

    async update(fileEntry: FileEntry): Promise<void> {
        await getDatabaseClient().fileEntry.update({
            data: {
                parentFolderId: fileEntry.parentFolderId,
                isPublic: fileEntry.isPublic,
                name: fileEntry.name,
            },
            where: { id: fileEntry.id },
        });
    },

    async updateVisibilityForIds(
        fileEntryIds: readonly string[],
        isPublic: boolean,
    ): Promise<void> {
        if (fileEntryIds.length === 0) {
            return;
        }

        await getDatabaseClient().fileEntry.updateMany({
            data: { isPublic },
            where: { id: { in: [...fileEntryIds] } },
        });
    },

    async findById(fileEntryId: string): Promise<FileEntry | null> {
        const row = await getDatabaseClient().fileEntry.findUnique({
            where: { id: fileEntryId },
        });

        return row ? new FileEntry(row) : null;
    },

    async findByDocumentId(documentId: string): Promise<FileEntry | null> {
        const row = await getDatabaseClient().fileEntry.findUnique({
            where: { documentId },
        });

        return row ? new FileEntry(row) : null;
    },

    async deleteManyByIds(fileEntryIds: readonly string[]): Promise<void> {
        if (fileEntryIds.length === 0) {
            return;
        }

        await getDatabaseClient().fileEntry.deleteMany({
            where: { id: { in: [...fileEntryIds] } },
        });
    },
};
