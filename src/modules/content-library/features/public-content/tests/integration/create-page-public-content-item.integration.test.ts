import { describe, expect, it } from "vitest";

import { documentService } from "@/building-blocks/document";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { redirectMock } from "@/tests/integration/module-test-doubles";
import {
    signInAsSeededSystemAdministrator,
    signInAsSeededSystemModerator,
} from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { createDraftContentPageAction } from "../../application/create-draft-content-page/create-draft-content-page.action";
import { createPagePublicContentItemAction } from "../../application/create-page-public-content-item/create-page-public-content-item.action";
import { ContentPageHtmlMaxLength } from "../../domain/content-page";
import { PublicContentItemType } from "../../domain/public-content-item-type";
import { publicContentReadOnlyRepository } from "../../infrastructure/public-content-read-only-repository";
import { publicContentTestingRepository } from "./public-content-testing-repository";

async function createDraftPageId(): Promise<string> {
    const result = await createDraftContentPageAction();
    if (!result.isSuccess) {
        throw new Error("Expected createDraftContentPageAction to succeed");
    }
    return result.value.pageId;
}

describe("createPagePublicContentItemAction", () => {
    describe("success", () => {
        it("persists the page with sanitized html content and redirects to the list", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const name = uniqueName("Page");
            const pageId = await createDraftPageId();
            redirectMock.mockClear();

            // Act
            await createPagePublicContentItemAction({
                type: PublicContentItemType.Page,
                name,
                pageId,
                htmlContent: "<p>Hello</p><script>alert(1)</script>",
                isPublic: "on",
            });

            // Assert
            expect(redirectMock).toHaveBeenLastCalledWith(
                "/admin/public-content",
            );
            const items = await publicContentReadOnlyRepository.findAll();
            const persisted = items.find((item) => item.name === name);
            expect(persisted?.isPublic).toBe(true);
            expect(persisted?.pageId).toBe(pageId);

            const contentPage =
                await publicContentTestingRepository.findContentPageById(
                    pageId,
                );
            expect(contentPage?.htmlContent).toBe("<p>Hello</p>");
        });

        it("persists a reference with the reference type and redirects to the list", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const name = uniqueName("Reference");
            const pageId = await createDraftPageId();
            redirectMock.mockClear();

            // Act
            await createPagePublicContentItemAction({
                type: PublicContentItemType.ReferencePage,
                name,
                pageId,
                htmlContent: "<p>Hello</p>",
                isPublic: "on",
            });

            // Assert
            expect(redirectMock).toHaveBeenLastCalledWith(
                "/admin/public-content",
            );
            const items = await publicContentReadOnlyRepository.findAll();
            const persisted = items.find((item) => item.name === name);
            expect(persisted?.type).toBe(PublicContentItemType.ReferencePage);
            expect(persisted?.pageId).toBe(pageId);
        });

        it("deletes a previously uploaded document no longer referenced in the saved content", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const pageId = await createDraftPageId();
            const uploaded = await documentService.createGeneratedDocument({
                body: Buffer.from("test"),
                contentType: "image/png",
                name: "fixture.png",
                scopeId: pageId,
            });
            if (!uploaded.isSuccess) {
                throw new Error(
                    "Expected createGeneratedDocument to succeed in test setup",
                );
            }

            // Act
            await createPagePublicContentItemAction({
                type: PublicContentItemType.Page,
                name: uniqueName("Page Without Image"),
                pageId,
                htmlContent: "<p>No image here</p>",
                isPublic: undefined,
            });

            // Assert
            const scopeId = await documentService.getScopeId(
                uploaded.value.documentId,
            );
            expectFailureResult(scopeId, { kind: failureKind.notFound });
        });

        it("keeps a previously uploaded document still referenced in the saved content", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const pageId = await createDraftPageId();
            const uploaded = await documentService.createGeneratedDocument({
                body: Buffer.from("test"),
                contentType: "image/png",
                name: "fixture.png",
                scopeId: pageId,
            });
            if (!uploaded.isSuccess) {
                throw new Error(
                    "Expected createGeneratedDocument to succeed in test setup",
                );
            }

            // Act
            await createPagePublicContentItemAction({
                type: PublicContentItemType.Page,
                name: uniqueName("Page With Image"),
                pageId,
                htmlContent: `<img src="/public-content/documents/${uploaded.value.documentId}">`,
                isPublic: undefined,
            });

            // Assert
            const scopeId = await documentService.getScopeId(
                uploaded.value.documentId,
            );
            expectSuccessResult(scopeId);
            expect(scopeId.value).toBe(pageId);
        });
    });

    describe("failure", () => {
        it("rejects html content exceeding the maximum length", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const pageId = await createDraftPageId();

            // Act
            const result = await createPagePublicContentItemAction({
                type: PublicContentItemType.Page,
                name: uniqueName("Too Long Page"),
                pageId,
                htmlContent: "x".repeat(ContentPageHtmlMaxLength + 1),
                isPublic: undefined,
            });

            // Assert
            expectFailureResult(result, { issuePaths: [["htmlContent"]] });
        });

        it("does not find a pageId that was never created", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act
            const result = await createPagePublicContentItemAction({
                type: PublicContentItemType.Page,
                name: uniqueName("Missing Draft Page"),
                pageId: createUuid(),
                htmlContent: "<p>Hello</p>",
                isPublic: undefined,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("forbids a user without the public content manage permission", async () => {
            // Arrange
            await signInAsSeededSystemAdministrator();

            // Act / Assert
            await expect(
                createPagePublicContentItemAction({
                    type: PublicContentItemType.Page,
                    name: uniqueName("Forbidden Page"),
                    pageId: createUuid(),
                    htmlContent: "<p>Hello</p>",
                    isPublic: undefined,
                }),
            ).rejects.toThrow();
        });
    });
});
