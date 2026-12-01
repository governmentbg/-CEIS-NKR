import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import type { ConcedentRootFolderEntry } from "../domain/concedent-root-folder-entry";
import { ConcedentRootFolders } from "../domain/concedent-root-folders";

export const concedentRootFoldersRepository = {
    async create(concedentRootFolders: ConcedentRootFolders): Promise<void> {
        await getDatabaseClient().concedentRootFolders.create({
            data: {
                id: concedentRootFolders.id,
                concedentOrganizationId:
                    concedentRootFolders.concedentOrganizationId,
            } satisfies OmitAuditFields<Prisma.ConcedentRootFoldersUncheckedCreateInput> as Prisma.ConcedentRootFoldersUncheckedCreateInput,
        });

        await getDatabaseClient().concedentRootFolderEntry.createMany({
            data: concedentRootFolders.entries.map((entry) => ({
                id: entry.id,
                concedentRootFoldersId: concedentRootFolders.id,
                folderId: entry.folderId,
            })),
        });
    },

    async findByConcedentOrganizationId(
        concedentOrganizationId: string,
    ): Promise<ConcedentRootFolders | null> {
        const row = await getDatabaseClient().concedentRootFolders.findUnique({
            where: { concedentOrganizationId },
            include: { folderEntries: true },
        });

        if (!row) return null;

        return new ConcedentRootFolders({
            ...row,
            entries: row.folderEntries,
        });
    },

    async addFolderEntry(entry: ConcedentRootFolderEntry): Promise<void> {
        await getDatabaseClient().concedentRootFolderEntry.create({
            data: {
                id: entry.id,
                concedentRootFoldersId: entry.concedentRootFoldersId,
                folderId: entry.folderId,
            },
        });
    },

    async removeFolderEntry(
        concedentRootFoldersId: string,
        folderId: string,
    ): Promise<void> {
        await getDatabaseClient().concedentRootFolderEntry.deleteMany({
            where: { concedentRootFoldersId, folderId },
        });
    },

    async removeFolderEntriesByFolderIds(
        folderIds: readonly string[],
    ): Promise<void> {
        if (folderIds.length === 0) {
            return;
        }

        await getDatabaseClient().concedentRootFolderEntry.deleteMany({
            where: { folderId: { in: [...folderIds] } },
        });
    },
};
