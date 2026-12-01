import { describe, expect, it } from "vitest";

import { documentService } from "@/building-blocks/document";
import { createUuid } from "@/building-blocks/domain/ids";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    signInAsSeededSystemModerator,
    signOut,
} from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { GET } from "./route";

const zipSignature = Buffer.from([0x50, 0x4b]);

async function createFolder({
    name,
    parentFolderId = null,
    isPublic,
}: {
    readonly name: string;
    readonly parentFolderId?: string | null;
    readonly isPublic: boolean;
}) {
    const now = new Date();
    const createdByUserId = createUuid();
    return prisma.folder.create({
        data: {
            id: createUuid(),
            name,
            parentFolderId,
            type: "dynamic",
            isPublic,
            createdAt: now,
            updatedAt: now,
            createdByUserId,
            updatedByUserId: createdByUserId,
        },
    });
}

async function createPublicFileEntry(
    folderId: string,
    name: string,
): Promise<void> {
    const created = await documentService.createGeneratedDocument({
        body: Buffer.from("fixture content"),
        contentType: "image/png",
        name,
        scopeId: folderId,
    });
    if (!created.isSuccess) {
        throw new Error(
            "Expected createGeneratedDocument to succeed in test setup",
        );
    }

    const now = new Date();
    const createdByUserId = createUuid();
    await prisma.fileEntry.create({
        data: {
            id: createUuid(),
            documentId: created.value.documentId,
            name,
            parentFolderId: folderId,
            isPublic: true,
            createdAt: now,
            updatedAt: now,
            createdByUserId,
            updatedByUserId: createdByUserId,
        },
    });
}

async function createFolderLinkItem({
    folderId,
    isPublic,
}: {
    readonly folderId: string;
    readonly isPublic: boolean;
}) {
    const now = new Date();
    const createdByUserId = createUuid();
    return prisma.publicContentItem.create({
        data: {
            id: createUuid(),
            type: "internal_folder_link",
            name: uniqueName("Route Test Folder Link"),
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

function get(publicContentItemId: string, folderId: string | null) {
    const url = new URL(
        `http://localhost/public-content/internal-links/${publicContentItemId}/download`,
    );
    if (folderId) {
        url.searchParams.set("folderId", folderId);
    }
    return GET(new Request(url), {
        params: Promise.resolve({ publicContentItemId }),
    });
}

describe("GET /public-content/internal-links/[publicContentItemId]/download", () => {
    describe("success", () => {
        it("streams a zip for an anonymous request to a fully public chain and a published item", async () => {
            // Arrange
            const root = await createFolder({
                name: uniqueName("Root"),
                isPublic: true,
            });
            await createPublicFileEntry(root.id, "file.png");
            const item = await createFolderLinkItem({
                folderId: root.id,
                isPublic: true,
            });
            signOut();

            // Act
            const response = await get(item.id, root.id);
            const bytes = Buffer.from(await response.arrayBuffer());

            // Assert
            expect(response.status).toBe(200);
            expect(response.headers.get("content-type")).toBe(
                "application/zip",
            );
            expect(response.headers.get("content-disposition")).toContain(
                root.name,
            );
            expect(bytes.subarray(0, 2)).toEqual(zipSignature);
        });

        it("streams a zip for an unpublished item when the caller is an admin, given a fully public chain", async () => {
            // Arrange
            const root = await createFolder({
                name: uniqueName("Root"),
                isPublic: true,
            });
            await createPublicFileEntry(root.id, "file.png");
            const item = await createFolderLinkItem({
                folderId: root.id,
                isPublic: false,
            });
            await signInAsSeededSystemModerator();

            // Act
            const response = await get(item.id, root.id);
            const bytes = Buffer.from(await response.arrayBuffer());

            // Assert
            expect(response.status).toBe(200);
            expect(bytes.subarray(0, 2)).toEqual(zipSignature);
        });
    });

    describe("failure", () => {
        it("forbids an anonymous request when the item is unpublished", async () => {
            // Arrange
            const root = await createFolder({
                name: uniqueName("Root"),
                isPublic: true,
            });
            const item = await createFolderLinkItem({
                folderId: root.id,
                isPublic: false,
            });
            signOut();

            // Act / Assert
            await expect(get(item.id, root.id)).rejects.toThrow();
        });

        it("does not find a chain broken by a private ancestor, even for an admin session", async () => {
            // Arrange
            const root = await createFolder({
                name: uniqueName("Root"),
                isPublic: true,
            });
            const privateSub = await createFolder({
                name: uniqueName("Private"),
                parentFolderId: root.id,
                isPublic: false,
            });
            const item = await createFolderLinkItem({
                folderId: root.id,
                isPublic: true,
            });
            await signInAsSeededSystemModerator();

            // Act
            const response = await get(item.id, privateSub.id);

            // Assert
            expect(response.status).toBe(404);
        });

        it("does not find a request missing the folderId query parameter", async () => {
            // Arrange
            const root = await createFolder({
                name: uniqueName("Root"),
                isPublic: true,
            });
            const item = await createFolderLinkItem({
                folderId: root.id,
                isPublic: true,
            });
            signOut();

            // Act
            const response = await get(item.id, null);

            // Assert
            expect(response.status).toBe(404);
        });

        it("does not find a request with a malformed publicContentItemId", async () => {
            // Arrange
            const root = await createFolder({
                name: uniqueName("Root"),
                isPublic: true,
            });
            signOut();

            // Act
            const response = await get("not-a-uuid", root.id);

            // Assert
            expect(response.status).toBe(404);
        });

        it("does not find a request with a malformed folderId", async () => {
            // Arrange
            const root = await createFolder({
                name: uniqueName("Root"),
                isPublic: true,
            });
            const item = await createFolderLinkItem({
                folderId: root.id,
                isPublic: true,
            });
            signOut();

            // Act
            const response = await get(item.id, "not-a-uuid");

            // Assert
            expect(response.status).toBe(404);
        });
    });
});
