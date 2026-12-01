import { describe, expect, it } from "vitest";

import { documentService } from "@/building-blocks/document";
import { failureKind } from "@/building-blocks/domain/result";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { signInAsSeededSystemModerator } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { createDraftContentPageAction } from "../../application/create-draft-content-page/create-draft-content-page.action";
import { createPagePublicContentItemAction } from "../../application/create-page-public-content-item/create-page-public-content-item.action";
import { sweepPageDocuments } from "../../application/sweep-page-documents";
import { PublicContentItemType } from "../../domain/public-content-item-type";
import { publicContentTestingRepository } from "./public-content-testing-repository";

const graceHours = 24;

async function createDraftPageId(): Promise<string> {
    await signInAsSeededSystemModerator();
    const result = await createDraftContentPageAction();
    if (!result.isSuccess) {
        throw new Error("Expected createDraftContentPageAction to succeed");
    }
    return result.value.pageId;
}

async function createUnlinkedContentPage({
    createdAt,
}: {
    readonly createdAt: Date;
}): Promise<string> {
    const pageId = await createDraftPageId();

    await prisma.contentPage.update({
        data: { createdAt, updatedAt: createdAt },
        where: { id: pageId },
    });

    return pageId;
}

async function createLinkedPage({
    name,
    htmlContent,
}: {
    readonly name: string;
    readonly htmlContent: string;
}): Promise<string> {
    const pageId = await createDraftPageId();

    await createPagePublicContentItemAction({
        type: PublicContentItemType.Page,
        name,
        pageId,
        htmlContent,
        isPublic: undefined,
    });

    return pageId;
}

async function createScopedDocument(
    scopeId: string,
    { createdAt }: { readonly createdAt?: Date } = {},
): Promise<string> {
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
    if (createdAt) {
        await prisma.document.update({
            data: { createdAt },
            where: { id: created.value.documentId },
        });
    }
    return created.value.documentId;
}

describe("sweepPageDocuments", () => {
    describe("success", () => {
        it("deletes an abandoned draft older than the grace period, with its documents", async () => {
            // Arrange
            const oldEnough = new Date(
                Date.now() - (graceHours + 1) * 60 * 60 * 1000,
            );
            const pageId = await createUnlinkedContentPage({
                createdAt: oldEnough,
            });
            const documentId = await createScopedDocument(pageId);

            // Act
            await sweepPageDocuments();

            // Assert
            const persisted =
                await publicContentTestingRepository.findContentPageById(
                    pageId,
                );
            expect(persisted).toBeNull();
            const scopeId = await documentService.getScopeId(documentId);
            expectFailureResult(scopeId, { kind: failureKind.notFound });
        });

        it("does not touch an unlinked draft still within the grace period", async () => {
            // Arrange
            const pageId = await createUnlinkedContentPage({
                createdAt: new Date(),
            });
            const documentId = await createScopedDocument(pageId);

            // Act
            await sweepPageDocuments();

            // Assert
            const persisted =
                await publicContentTestingRepository.findContentPageById(
                    pageId,
                );
            expect(persisted).not.toBeNull();
            const scopeId = await documentService.getScopeId(documentId);
            expectSuccessResult(scopeId);
            expect(scopeId.value).toBe(pageId);
        });

        it("deletes a stale unreferenced document on a linked page as a backstop", async () => {
            // Arrange
            const pageId = await createLinkedPage({
                name: uniqueName("Linked Page"),
                htmlContent: "<p>Current</p>",
            });
            const oldEnough = new Date(
                Date.now() - (graceHours + 1) * 60 * 60 * 1000,
            );
            const documentId = await createScopedDocument(pageId, {
                createdAt: oldEnough,
            });

            // Act
            await sweepPageDocuments();

            // Assert
            const persisted =
                await publicContentTestingRepository.findContentPageById(
                    pageId,
                );
            expect(persisted?.htmlContent).toBe("<p>Current</p>");
            const scopeId = await documentService.getScopeId(documentId);
            expectFailureResult(scopeId, { kind: failureKind.notFound });
        });

        it("keeps a freshly uploaded, unreferenced document on a linked page within the grace period", async () => {
            // Arrange
            const pageId = await createLinkedPage({
                name: uniqueName("Linked Page With Fresh Upload"),
                htmlContent: "<p>Current</p>",
            });
            const documentId = await createScopedDocument(pageId);

            // Act
            await sweepPageDocuments();

            // Assert
            const scopeId = await documentService.getScopeId(documentId);
            expectSuccessResult(scopeId);
            expect(scopeId.value).toBe(pageId);
        });

        it("keeps a document still referenced on a linked page", async () => {
            // Arrange
            const pageId = await createLinkedPage({
                name: uniqueName("Linked Page With Image"),
                htmlContent: "<p>Placeholder</p>",
            });
            const oldEnough = new Date(
                Date.now() - (graceHours + 1) * 60 * 60 * 1000,
            );
            const documentId = await createScopedDocument(pageId, {
                createdAt: oldEnough,
            });
            await prisma.contentPage.update({
                data: {
                    htmlContent: `<img src="/public-content/documents/${documentId}">`,
                },
                where: { id: pageId },
            });

            // Act
            await sweepPageDocuments();

            // Assert
            const scopeId = await documentService.getScopeId(documentId);
            expectSuccessResult(scopeId);
            expect(scopeId.value).toBe(pageId);
        });
    });
});
