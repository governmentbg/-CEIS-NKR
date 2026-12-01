import { createUuid } from "@/building-blocks/domain/ids";
import { prisma } from "@/building-blocks/infrastructure/database";
import { FolderType } from "../../domain/folder-type";

export async function createFolder({
    name,
    parentFolderId = null,
    isPublic = false,
    type = FolderType.dynamic,
    createdByUserId = createUuid(),
}: {
    readonly name: string;
    readonly parentFolderId?: string | null;
    readonly isPublic?: boolean;
    readonly type?: FolderType;
    readonly createdByUserId?: string;
}) {
    const now = new Date();
    return prisma.folder.create({
        data: {
            id: createUuid(),
            name,
            parentFolderId,
            type,
            isPublic,
            createdAt: now,
            updatedAt: now,
            createdByUserId,
            updatedByUserId: createdByUserId,
        },
    });
}

export async function grantFolderAccess({
    folderId,
    organizationId,
    accessGivenBy = createUuid(),
}: {
    readonly folderId: string;
    readonly organizationId: string;
    readonly accessGivenBy?: string;
}): Promise<void> {
    await prisma.folderAccess.create({
        data: {
            id: createUuid(),
            folderId,
            organizationId,
            accessGivenBy,
            accessGivenAt: new Date(),
        },
    });
}

export async function setConcedentRootFolders({
    concedentOrganizationId,
    folderIds,
    createdByUserId = createUuid(),
}: {
    readonly concedentOrganizationId: string;
    readonly folderIds: readonly string[];
    readonly createdByUserId?: string;
}): Promise<void> {
    const now = new Date();
    await prisma.concedentRootFolders.create({
        data: {
            id: createUuid(),
            concedentOrganizationId,
            createdAt: now,
            updatedAt: now,
            createdByUserId,
            updatedByUserId: createdByUserId,
            folderEntries: {
                create: folderIds.map((folderId) => ({
                    id: createUuid(),
                    folderId,
                })),
            },
        },
    });
}
