import { createUuid } from "@/building-blocks/domain/ids";
import { prisma } from "@/building-blocks/infrastructure/database";
import { PublicContentItemType } from "../../domain/public-content-item-type";

export async function createExternalLinkPublicContentItem({
    name,
    externalUrl,
    isPublic = false,
    createdByUserId = createUuid(),
}: {
    readonly name: string;
    readonly externalUrl: string;
    readonly isPublic?: boolean;
    readonly createdByUserId?: string;
}) {
    const now = new Date();
    return prisma.publicContentItem.create({
        data: {
            id: createUuid(),
            type: PublicContentItemType.ExternalLink,
            name,
            isPublic,
            externalUrl,
            folderId: null,
            fileEntryId: null,
            pageId: null,
            createdAt: now,
            updatedAt: now,
            createdByUserId,
            updatedByUserId: createdByUserId,
        },
    });
}

export async function createInternalFileLinkPublicContentItem({
    name,
    fileEntryId,
    isPublic = false,
    createdByUserId = createUuid(),
}: {
    readonly name: string;
    readonly fileEntryId: string;
    readonly isPublic?: boolean;
    readonly createdByUserId?: string;
}) {
    const now = new Date();
    return prisma.publicContentItem.create({
        data: {
            id: createUuid(),
            type: PublicContentItemType.InternalFileLink,
            name,
            isPublic,
            externalUrl: null,
            folderId: null,
            fileEntryId,
            pageId: null,
            createdAt: now,
            updatedAt: now,
            createdByUserId,
            updatedByUserId: createdByUserId,
        },
    });
}

export async function createInternalFolderLinkPublicContentItem({
    name,
    folderId,
    isPublic = false,
    createdByUserId = createUuid(),
}: {
    readonly name: string;
    readonly folderId: string;
    readonly isPublic?: boolean;
    readonly createdByUserId?: string;
}) {
    const now = new Date();
    return prisma.publicContentItem.create({
        data: {
            id: createUuid(),
            type: PublicContentItemType.InternalFolderLink,
            name,
            isPublic,
            externalUrl: null,
            folderId,
            fileEntryId: null,
            pageId: null,
            createdAt: now,
            updatedAt: now,
            createdByUserId,
            updatedByUserId: createdByUserId,
        },
    });
}
