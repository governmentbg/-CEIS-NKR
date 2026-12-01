import "server-only";

import { createUuid } from "@/building-blocks/domain/ids";
import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import { Prisma } from "@/generated/prisma/client";
import { Folder } from "../domain/folder";
import { FolderType } from "../domain/folder-type";

export const folderRepository = {
    async create(folder: Folder): Promise<void> {
        await getDatabaseClient().folder.create({
            data: {
                id: folder.id,
                name: folder.name,
                parentFolderId: folder.parentFolderId,
                type: folder.type,
                isPublic: folder.isPublic,
            } satisfies OmitAuditFields<Prisma.FolderUncheckedCreateInput> as Prisma.FolderUncheckedCreateInput,
        });

        if (folder.accesses.length === 0) {
            return;
        }

        await getDatabaseClient().folderAccess.createMany({
            data: folder.accesses.map((access) => ({
                id: access.id,
                folderId: folder.id,
                organizationId: access.organizationId,
                accessGivenBy: access.accessGivenBy,
                accessGivenAt: access.accessGivenAt,
            })),
        });
    },

    async update(folder: Folder): Promise<void> {
        await getDatabaseClient().folder.update({
            data: {
                name: folder.name,
                isPublic: folder.isPublic,
                parentFolderId: folder.parentFolderId,
            },
            where: { id: folder.id },
        });
    },

    async findById(folderId: string): Promise<Folder | null> {
        const row = await getDatabaseClient().folder.findUnique({
            where: { id: folderId },
            include: { folderAccesses: true },
        });

        if (!row) return null;

        return new Folder({ ...row, accesses: row.folderAccesses });
    },

    async lockPublicStatusById(folderId: string): Promise<boolean | null> {
        const rows = await getDatabaseClient().$queryRaw<
            { isPublic: boolean }[]
        >`SELECT "isPublic" FROM "folder" WHERE "id" = ${folderId}::uuid FOR UPDATE`;

        return rows[0]?.isPublic ?? null;
    },

    async lockManyByIdsForUpdate(folderIds: readonly string[]): Promise<void> {
        if (folderIds.length === 0) {
            return;
        }

        await getDatabaseClient().$queryRaw`
            SELECT "id" FROM "folder"
            WHERE "id" IN (${Prisma.join(
                folderIds.map((folderId) => Prisma.sql`${folderId}::uuid`),
            )})
            FOR UPDATE
        `;
    },

    async findSystemFolderByIds(folderIds: string[]): Promise<Folder | null> {
        const row = await getDatabaseClient().folder.findFirst({
            where: {
                id: { in: [...folderIds] },
                type: FolderType.system,
            },
            include: { folderAccesses: true },
        });

        if (!row) return null;

        return new Folder({ ...row, accesses: row.folderAccesses });
    },

    async findSystemRootFolderByName(name: string): Promise<Folder | null> {
        const row = await getDatabaseClient().folder.findFirst({
            where: { name, parentFolderId: null, type: FolderType.system },
            include: { folderAccesses: true },
        });

        if (!row) return null;

        return new Folder({ ...row, accesses: row.folderAccesses });
    },

    async updateVisibilityForIds(
        folderIds: readonly string[],
        isPublic: boolean,
    ): Promise<void> {
        if (folderIds.length === 0) {
            return;
        }

        await getDatabaseClient().folder.updateMany({
            data: { isPublic },
            where: { id: { in: [...folderIds] } },
        });
    },

    async revokeAccessForFolderIds(
        folderIds: readonly string[],
        organizationId: string,
    ): Promise<void> {
        if (folderIds.length === 0) {
            return;
        }

        await getDatabaseClient().folderAccess.deleteMany({
            where: { folderId: { in: [...folderIds] }, organizationId },
        });
    },

    async deleteManyByIds(folderIds: readonly string[]): Promise<void> {
        if (folderIds.length === 0) {
            return;
        }

        await getDatabaseClient().folderAccess.deleteMany({
            where: {
                folderId: { in: [...folderIds] },
                folder: { type: FolderType.dynamic },
            },
        });
        await getDatabaseClient().folder.deleteMany({
            where: { id: { in: [...folderIds] }, type: FolderType.dynamic },
        });
    },

    async grantAccessForFolderIds(
        folderIds: readonly string[],
        organizationId: string,
        accessGivenBy: string | null,
    ): Promise<void> {
        if (folderIds.length === 0) {
            return;
        }

        await getDatabaseClient().folderAccess.createMany({
            data: folderIds.map((folderId) => ({
                id: createUuid(),
                folderId,
                organizationId,
                accessGivenBy,
            })),
            skipDuplicates: true,
        });
    },
};
