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

async function createPageWithVisibility(
    isPublic: boolean,
): Promise<{ readonly pageId: string }> {
    const now = new Date();
    const createdByUserId = createUuid();
    const pageId = createUuid();

    await prisma.contentPage.create({
        data: {
            id: pageId,
            htmlContent: "<p>Content</p>",
            createdAt: now,
            updatedAt: now,
            createdByUserId,
            updatedByUserId: createdByUserId,
        },
    });
    await prisma.publicContentItem.create({
        data: {
            id: createUuid(),
            type: "page",
            name: uniqueName("Route Test Page"),
            isPublic,
            externalUrl: null,
            folderId: null,
            fileEntryId: null,
            pageId,
            createdAt: now,
            updatedAt: now,
            createdByUserId,
            updatedByUserId: createdByUserId,
        },
    });

    return { pageId };
}

async function createScopedDocument(scopeId: string): Promise<string> {
    const created = await documentService.createGeneratedDocument({
        body: Buffer.from("test"),
        contentType: "image/png",
        name: "fixture.png",
        scopeId,
    });
    if (!created.isSuccess) {
        throw new Error(
            "Expected createGeneratedDocument to succeed in test setup",
        );
    }
    return created.value.documentId;
}

function get(documentId: string) {
    return GET(
        new Request(`http://localhost/public-content/documents/${documentId}`),
        {
            params: Promise.resolve({ documentId }),
        },
    );
}

describe("GET /public-content/documents/[documentId]", () => {
    describe("success", () => {
        it("redirects to a download url for an anonymous request for a document belonging to a public page", async () => {
            // Arrange
            const { pageId } = await createPageWithVisibility(true);
            const documentId = await createScopedDocument(pageId);
            signOut();

            // Act
            const response = await get(documentId);

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBeTruthy();
        });

        it("redirects to a download url for an authorized admin request for a document belonging to a private page", async () => {
            // Arrange
            const { pageId } = await createPageWithVisibility(false);
            const documentId = await createScopedDocument(pageId);
            await signInAsSeededSystemModerator();

            // Act
            const response = await get(documentId);

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBeTruthy();
        });
    });

    describe("failure", () => {
        it("forbids an anonymous request for a document belonging to a private page", async () => {
            // Arrange
            const { pageId } = await createPageWithVisibility(false);
            const documentId = await createScopedDocument(pageId);
            signOut();

            // Act / Assert
            await expect(get(documentId)).rejects.toThrow();
        });

        it("does not find a document that does not exist", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act / Assert
            await expect(get(createUuid())).rejects.toMatchObject({
                digest: "NEXT_HTTP_ERROR_FALLBACK;404",
            });
        });
    });
});
