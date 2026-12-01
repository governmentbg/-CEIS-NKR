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

async function createNewsArticleWithVisibility(
    isPublic: boolean,
): Promise<{ readonly newsArticleId: string }> {
    const now = new Date();
    const createdByUserId = createUuid();
    const newsArticleId = createUuid();

    await prisma.newsArticle.create({
        data: {
            id: newsArticleId,
            title: uniqueName("Route Test Article"),
            isPublic,
            isDraft: false,
            htmlContent: "<p>Content</p>",
            contentText: "Content",
            publishedAt: isPublic ? now : null,
            publishedByUserId: isPublic ? createdByUserId : null,
            lastEditedAt: now,
            lastEditedByUserId: createdByUserId,
            createdAt: now,
            updatedAt: now,
            createdByUserId,
            updatedByUserId: createdByUserId,
        },
    });

    return { newsArticleId };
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
    return GET(new Request(`http://localhost/news/documents/${documentId}`), {
        params: Promise.resolve({ documentId }),
    });
}

describe("GET /news/documents/[documentId]", () => {
    describe("success", () => {
        it("redirects to a download url for an anonymous request for a document belonging to a public article", async () => {
            // Arrange
            const { newsArticleId } =
                await createNewsArticleWithVisibility(true);
            const documentId = await createScopedDocument(newsArticleId);
            signOut();

            // Act
            const response = await get(documentId);

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBeTruthy();
        });

        it("redirects to a download url for an authorized admin request for a document belonging to a private article", async () => {
            // Arrange
            const { newsArticleId } =
                await createNewsArticleWithVisibility(false);
            const documentId = await createScopedDocument(newsArticleId);
            await signInAsSeededSystemModerator();

            // Act
            const response = await get(documentId);

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBeTruthy();
        });
    });

    describe("failure", () => {
        it("forbids an anonymous request for a document belonging to a private article", async () => {
            // Arrange
            const { newsArticleId } =
                await createNewsArticleWithVisibility(false);
            const documentId = await createScopedDocument(newsArticleId);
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

        it("does not find a document scoped to something other than a news article", async () => {
            // Arrange
            const documentId = await createScopedDocument(createUuid());
            await signInAsSeededSystemModerator();

            // Act / Assert
            await expect(get(documentId)).rejects.toMatchObject({
                digest: "NEXT_HTTP_ERROR_FALLBACK;404",
            });
        });
    });
});
