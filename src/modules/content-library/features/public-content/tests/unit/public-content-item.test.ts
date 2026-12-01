import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import {
    type CreatePublicContentItemInput,
    PublicContentItem,
    PublicContentItemNameMaxLength,
} from "../../domain/public-content-item";
import { PublicContentItemType } from "../../domain/public-content-item-type";

const VALID_UUID_1 = "11111111-1111-7111-8111-111111111111";
const VALID_UUID_2 = "22222222-2222-7222-8222-222222222222";

function buildExternalLinkInput(
    overrides: Partial<{ name: string; externalUrl: string }> = {},
): CreatePublicContentItemInput {
    return {
        type: PublicContentItemType.ExternalLink,
        name: "External Site",
        isPublic: false,
        externalUrl: "https://example.com",
        ...overrides,
    };
}

function buildItem(): PublicContentItem {
    const result = PublicContentItem.create(buildExternalLinkInput());
    if (!result.isSuccess) {
        throw new Error(
            "Expected PublicContentItem.create to succeed in test setup",
        );
    }
    return result.value;
}

function buildFolderLinkItem(): PublicContentItem {
    const result = PublicContentItem.create({
        type: PublicContentItemType.InternalFolderLink,
        isPublic: false,
        name: "Folder Link",
        folderId: VALID_UUID_1,
    });
    if (!result.isSuccess) {
        throw new Error(
            "Expected PublicContentItem.create to succeed in test setup",
        );
    }
    return result.value;
}

function buildFileLinkItem(): PublicContentItem {
    const result = PublicContentItem.create({
        type: PublicContentItemType.InternalFileLink,
        isPublic: false,
        name: "File Link",
        fileEntryId: VALID_UUID_1,
    });
    if (!result.isSuccess) {
        throw new Error(
            "Expected PublicContentItem.create to succeed in test setup",
        );
    }
    return result.value;
}

describe("PublicContentItem.create", () => {
    describe("success", () => {
        it("trims the name and creates an external link item", () => {
            // Arrange
            const name = "External Site";
            const input = buildExternalLinkInput({ name: `  ${name}  ` });

            // Act
            const result = PublicContentItem.create(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.name).toBe(name);
            expect(result.value.type).toBe(PublicContentItemType.ExternalLink);
            expect(result.value.externalUrl).toBe("https://example.com");
            expect(result.value.folderId).toBeNull();
            expect(result.value.fileEntryId).toBeNull();
            expect(result.value.pageId).toBeNull();
            expect(result.value.isPublic).toBe(false);
        });

        it("creates an internal folder link item", () => {
            // Arrange
            const input: CreatePublicContentItemInput = {
                type: PublicContentItemType.InternalFolderLink,
                isPublic: true,
                name: "Folder Link",
                folderId: VALID_UUID_1,
            };

            // Act
            const result = PublicContentItem.create(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.type).toBe(
                PublicContentItemType.InternalFolderLink,
            );
            expect(result.value.folderId).toBe(VALID_UUID_1);
            expect(result.value.isPublic).toBe(true);
            expect(result.value.externalUrl).toBeNull();
        });

        it("creates an internal file link item", () => {
            // Arrange
            const input: CreatePublicContentItemInput = {
                type: PublicContentItemType.InternalFileLink,
                isPublic: false,
                name: "File Link",
                fileEntryId: VALID_UUID_1,
            };

            // Act
            const result = PublicContentItem.create(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.type).toBe(
                PublicContentItemType.InternalFileLink,
            );
            expect(result.value.isPublic).toBe(false);
            expect(result.value.fileEntryId).toBe(VALID_UUID_1);
        });

        it("creates a page item", () => {
            // Arrange
            const input: CreatePublicContentItemInput = {
                type: PublicContentItemType.Page,
                isPublic: true,
                name: "Page Link",
                pageId: VALID_UUID_1,
            };

            // Act
            const result = PublicContentItem.create(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.type).toBe(PublicContentItemType.Page);
            expect(result.value.isPublic).toBe(true);
            expect(result.value.pageId).toBe(VALID_UUID_1);
        });

        it("creates a reference item", () => {
            // Arrange
            const input: CreatePublicContentItemInput = {
                type: PublicContentItemType.ReferencePage,
                isPublic: true,
                name: "Reference Link",
                pageId: VALID_UUID_1,
            };

            // Act
            const result = PublicContentItem.create(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value.type).toBe(PublicContentItemType.ReferencePage);
            expect(result.value.isPublic).toBe(true);
            expect(result.value.pageId).toBe(VALID_UUID_1);
        });
    });

    describe("failure", () => {
        it("rejects an empty name", () => {
            // Arrange
            const input = buildExternalLinkInput({ name: "   " });

            // Act
            const result = PublicContentItem.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });

        it("rejects a name exceeding the maximum length", () => {
            // Arrange
            const input = buildExternalLinkInput({
                name: "x".repeat(PublicContentItemNameMaxLength + 1),
            });

            // Act
            const result = PublicContentItem.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });

        it("rejects an invalid externalUrl", () => {
            // Arrange
            const input = buildExternalLinkInput({
                externalUrl: "not a url",
            });

            // Act
            const result = PublicContentItem.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["externalUrl"]] });
        });

        it("rejects an invalid folderId", () => {
            // Arrange
            const input: CreatePublicContentItemInput = {
                type: PublicContentItemType.InternalFolderLink,
                isPublic: false,
                name: "Folder Link",
                folderId: "not-a-uuid",
            };

            // Act
            const result = PublicContentItem.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["folderId"]] });
        });

        it("rejects an invalid fileEntryId", () => {
            // Arrange
            const input: CreatePublicContentItemInput = {
                type: PublicContentItemType.InternalFileLink,
                isPublic: false,
                name: "File Link",
                fileEntryId: "not-a-uuid",
            };

            // Act
            const result = PublicContentItem.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["fileEntryId"]] });
        });

        it("rejects an invalid pageId", () => {
            // Arrange
            const input: CreatePublicContentItemInput = {
                type: PublicContentItemType.Page,
                isPublic: false,
                name: "Page Link",
                pageId: "not-a-uuid",
            };

            // Act
            const result = PublicContentItem.create(input);

            // Assert
            expectFailureResult(result, { issuePaths: [["pageId"]] });
        });
    });
});

describe("PublicContentItem.rename", () => {
    describe("success", () => {
        it("trims and updates the name", () => {
            // Arrange
            const item = buildItem();
            const newName = "New Name";

            // Act
            const result = item.rename(`  ${newName}  `);

            // Assert
            expectSuccessResult(result);
            expect(item.name).toBe(newName);
        });
    });

    describe("failure", () => {
        it("rejects an empty name", () => {
            // Arrange
            const item = buildItem();

            // Act
            const result = item.rename("   ");

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });

        it("rejects a name exceeding the maximum length", () => {
            // Arrange
            const item = buildItem();

            // Act
            const result = item.rename(
                "x".repeat(PublicContentItemNameMaxLength + 1),
            );

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });
    });
});

describe("PublicContentItem.setPublic", () => {
    describe("success", () => {
        it("makes a private item public", () => {
            // Arrange
            const item = buildItem();

            // Act
            const result = item.setPublic(true);

            // Assert
            expectSuccessResult(result);
            expect(item.isPublic).toBe(true);
        });

        it("makes a public item private", () => {
            // Arrange
            const item = buildItem();
            item.setPublic(true);

            // Act
            const result = item.setPublic(false);

            // Assert
            expectSuccessResult(result);
            expect(item.isPublic).toBe(false);
        });
    });
});

describe("PublicContentItem.updateExternalLink", () => {
    describe("success", () => {
        it("trims and updates the name, url and visibility together", () => {
            // Arrange
            const item = buildItem();
            const name = "Updated Site";
            const externalUrl = "https://updated.example.com";

            // Act
            const result = item.updateExternalLink({
                name: `  ${name}  `,
                externalUrl: `  ${externalUrl}  `,
                isPublic: true,
            });

            // Assert
            expectSuccessResult(result);
            expect(item.name).toBe(name);
            expect(item.externalUrl).toBe(externalUrl);
            expect(item.isPublic).toBe(true);
        });
    });

    describe("failure", () => {
        it("rejects an empty name", () => {
            // Arrange
            const item = buildItem();

            // Act
            const result = item.updateExternalLink({
                name: "   ",
                externalUrl: "https://example.com",
                isPublic: false,
            });

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });

        it("rejects a name exceeding the maximum length", () => {
            // Arrange
            const item = buildItem();

            // Act
            const result = item.updateExternalLink({
                name: "x".repeat(PublicContentItemNameMaxLength + 1),
                externalUrl: "https://example.com",
                isPublic: false,
            });

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });

        it("rejects an invalid externalUrl", () => {
            // Arrange
            const item = buildItem();

            // Act
            const result = item.updateExternalLink({
                name: "External Site",
                externalUrl: "not a url",
                isPublic: false,
            });

            // Assert
            expectFailureResult(result, { issuePaths: [["externalUrl"]] });
        });

        it("rejects updating an item that is not an external link", () => {
            // Arrange
            const result = PublicContentItem.create({
                type: PublicContentItemType.InternalFolderLink,
                isPublic: false,
                name: "Folder Link",
                folderId: VALID_UUID_1,
            });
            if (!result.isSuccess) {
                throw new Error(
                    "Expected PublicContentItem.create to succeed in test setup",
                );
            }
            const item = result.value;

            // Act
            const updateResult = item.updateExternalLink({
                name: "New Name",
                externalUrl: "https://example.com",
                isPublic: false,
            });

            // Assert
            expectFailureResult(updateResult, { kind: failureKind.state });
        });
    });
});

describe("PublicContentItem.updateInternalLink", () => {
    describe("success", () => {
        it("trims and updates the name, folder target and visibility together", () => {
            // Arrange
            const item = buildFolderLinkItem();
            const name = "Updated Folder Link";

            // Act
            const result = item.updateInternalLink({
                name: `  ${name}  `,
                isPublic: true,
                folderId: VALID_UUID_2,
            });

            // Assert
            expectSuccessResult(result);
            expect(item.name).toBe(name);
            expect(item.isPublic).toBe(true);
            expect(item.type).toBe(PublicContentItemType.InternalFolderLink);
            expect(item.folderId).toBe(VALID_UUID_2);
            expect(item.fileEntryId).toBeNull();
        });

        it("switches an internal folder link to an internal file link", () => {
            // Arrange
            const item = buildFolderLinkItem();

            // Act
            const result = item.updateInternalLink({
                name: "File Target",
                isPublic: true,
                fileEntryId: VALID_UUID_2,
            });

            // Assert
            expectSuccessResult(result);
            expect(item.type).toBe(PublicContentItemType.InternalFileLink);
            expect(item.fileEntryId).toBe(VALID_UUID_2);
            expect(item.folderId).toBeNull();
        });

        it("switches an internal file link to an internal folder link", () => {
            // Arrange
            const item = buildFileLinkItem();

            // Act
            const result = item.updateInternalLink({
                name: "Folder Target",
                isPublic: true,
                folderId: VALID_UUID_2,
            });

            // Assert
            expectSuccessResult(result);
            expect(item.type).toBe(PublicContentItemType.InternalFolderLink);
            expect(item.folderId).toBe(VALID_UUID_2);
            expect(item.fileEntryId).toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects an empty name", () => {
            // Arrange
            const item = buildFolderLinkItem();

            // Act
            const result = item.updateInternalLink({
                name: "   ",
                isPublic: false,
                folderId: VALID_UUID_2,
            });

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });

        it("rejects a name exceeding the maximum length", () => {
            // Arrange
            const item = buildFolderLinkItem();

            // Act
            const result = item.updateInternalLink({
                name: "x".repeat(PublicContentItemNameMaxLength + 1),
                isPublic: false,
                folderId: VALID_UUID_2,
            });

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });

        it("rejects an invalid folderId", () => {
            // Arrange
            const item = buildFolderLinkItem();

            // Act
            const result = item.updateInternalLink({
                name: "Folder Link",
                isPublic: false,
                folderId: "not-a-uuid",
            });

            // Assert
            expectFailureResult(result, { issuePaths: [["folderId"]] });
        });

        it("rejects an invalid fileEntryId", () => {
            // Arrange
            const item = buildFileLinkItem();

            // Act
            const result = item.updateInternalLink({
                name: "File Link",
                isPublic: false,
                fileEntryId: "not-a-uuid",
            });

            // Assert
            expectFailureResult(result, { issuePaths: [["fileEntryId"]] });
        });

        it("rejects updating an item that is not an internal folder or file link", () => {
            // Arrange
            const item = buildItem();

            // Act
            const result = item.updateInternalLink({
                name: "New Name",
                isPublic: false,
                folderId: VALID_UUID_1,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});
