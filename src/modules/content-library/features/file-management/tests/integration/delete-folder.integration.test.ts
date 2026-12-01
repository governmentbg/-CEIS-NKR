import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { auditTestingRepository } from "@/tests/integration/audit-testing-repository";
import {
    createConcedent,
    createPublicImageDocument,
} from "@/tests/integration/shared-initial-data-factory";
import { signInAsSeededSystemModerator } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { createInternalLinkPublicContentItemAction } from "../../../public-content/application/create-internal-link-public-content-item/create-internal-link-public-content-item.action";
import { changeFileVisibilityAction } from "../../application/change-file-visibility/change-file-visibility.action";
import { createFileEntryAction } from "../../application/create-file-entry/create-file-entry.action";
import { deleteFolderAction } from "../../application/delete-folder/delete-folder.action";
import { FolderType } from "../../domain/folder-type";
import { fileManagementTestingRepository } from "./file-management-testing-repository";
import {
    createFolder,
    grantFolderAccess,
    setConcedentRootFolders,
} from "./folder-initial-data-factory";

const missingFolderId = "00000000-0000-7000-8000-000000000000";

async function createFileEntry({
    folderId,
    name = "report.png",
}: {
    readonly folderId: string;
    readonly name?: string;
}) {
    const { documentId } = await createPublicImageDocument({
        scopeId: folderId,
    });
    const result = await createFileEntryAction({
        concedentOrganizationId: null,
        documentId,
        name,
        parentFolderId: folderId,
    });
    if (!result.isSuccess) {
        throw new Error(
            "Expected createFileEntryAction to succeed in test setup",
        );
    }
    return { documentId, fileEntryId: result.value.fileEntryId };
}

describe("deleteFolderAction", () => {
    describe("success", () => {
        it("deletes an empty folder", async () => {
            // Arrange
            const folder = await createFolder({ name: "Empty folder" });
            await signInAsSeededSystemModerator();

            // Act
            const result = await deleteFolderAction({
                concedentOrganizationId: null,
                folderId: folder.id,
            });

            // Assert
            expectSuccessResult(result);
            const persistedFolder =
                await fileManagementTestingRepository.findById(folder.id);
            expect(persistedFolder).toBeNull();
        });

        it("recursively deletes every descendant folder, file, and document", async () => {
            // Arrange
            const root = await createFolder({ name: "Root" });
            const child = await createFolder({
                name: "Child",
                parentFolderId: root.id,
            });
            await signInAsSeededSystemModerator();
            const { documentId } = await createFileEntry({
                folderId: child.id,
            });

            // Act
            const result = await deleteFolderAction({
                concedentOrganizationId: null,
                folderId: root.id,
            });

            // Assert
            expectSuccessResult(result);
            const persistedRoot =
                await fileManagementTestingRepository.findById(root.id);
            expect(persistedRoot).toBeNull();
            const persistedChild =
                await fileManagementTestingRepository.findById(child.id);
            expect(persistedChild).toBeNull();
            const persistedFileEntry =
                await fileManagementTestingRepository.findFileEntryByDocumentId(
                    documentId,
                );
            expect(persistedFileEntry).toBeNull();
            const persistedDocument = await prisma.document.findUnique({
                where: { id: documentId },
            });
            expect(persistedDocument).toBeNull();
        });

        it("removes folder access grants and concedent root folder entries for the deleted folder", async () => {
            // Arrange
            const root = await createFolder({ name: "Root With Access" });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("Ashgrove Municipality"),
                concedentName: uniqueName("Ashgrove Roads Concedent"),
            });
            await grantFolderAccess({ folderId: root.id, organizationId });
            await setConcedentRootFolders({
                concedentOrganizationId: organizationId,
                folderIds: [root.id],
            });
            const [folderAccess, concedentRootFoldersBefore] =
                await Promise.all([
                    fileManagementTestingRepository.findFolderAccess(
                        root.id,
                        organizationId,
                    ),
                    fileManagementTestingRepository.findConcedentRootFolders(
                        organizationId,
                    ),
                ]);
            const folderAccessId = folderAccess?.id ?? "";
            const concedentRootFolderEntryIds = (
                concedentRootFoldersBefore?.folderEntries ?? []
            ).map((entry) => entry.id);
            await signInAsSeededSystemModerator();

            // Act
            const result = await deleteFolderAction({
                concedentOrganizationId: null,
                folderId: root.id,
            });

            // Assert
            expectSuccessResult(result);
            const persistedFolderAccess =
                await fileManagementTestingRepository.findFolderAccess(
                    root.id,
                    organizationId,
                );
            expect(persistedFolderAccess).toBeNull();
            const concedentRootFolders =
                await fileManagementTestingRepository.findConcedentRootFolders(
                    organizationId,
                );
            expect(concedentRootFolders?.folderEntries).toEqual([]);
            const [auditedFolderAccessIds, auditedRootFolderEntryIds] =
                await Promise.all([
                    auditTestingRepository.findDeletedEntityIds(
                        "FolderAccess",
                        [folderAccessId],
                    ),
                    auditTestingRepository.findDeletedEntityIds(
                        "ConcedentRootFolderEntry",
                        concedentRootFolderEntryIds,
                    ),
                ]);
            expect(auditedFolderAccessIds).toEqual([folderAccessId]);
            expect(auditedRootFolderEntryIds).toEqual(
                concedentRootFolderEntryIds,
            );
        });

        it("deletes a dynamic folder as a concedent officer with access to it", async () => {
            // Arrange
            const folder = await createFolder({ name: "Root" });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("Kestrelbrook Municipality"),
                concedentName: uniqueName("Kestrelbrook Roads Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });
            await grantFolderAccess({ folderId: folder.id, organizationId });

            // Act
            const result = await deleteFolderAction({
                concedentOrganizationId: organizationId,
                folderId: folder.id,
            });

            // Assert
            expectSuccessResult(result);
            const persistedFolder =
                await fileManagementTestingRepository.findById(folder.id);
            expect(persistedFolder).toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects deleting a system folder", async () => {
            // Arrange
            const folder = await createFolder({
                name: "System folder",
                type: FolderType.system,
                isPublic: true,
            });
            await signInAsSeededSystemModerator();

            // Act
            const result = await deleteFolderAction({
                concedentOrganizationId: null,
                folderId: folder.id,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const persistedFolder =
                await fileManagementTestingRepository.findById(folder.id);
            expect(persistedFolder).not.toBeNull();
        });

        it("forbids a concedent employee whose role lacks the manage permission", async () => {
            // Arrange
            const folder = await createFolder({ name: "Root" });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("Ashgrove Municipality"),
                concedentName: uniqueName("Ashgrove Roads Concedent"),
                roles: [authorizationRoleNames.organizationAdministrator],
                signInAsConcedent: true,
            });
            await grantFolderAccess({ folderId: folder.id, organizationId });

            // Act / Assert
            await expect(
                deleteFolderAction({
                    concedentOrganizationId: organizationId,
                    folderId: folder.id,
                }),
            ).rejects.toThrow();
            const persistedFolder =
                await fileManagementTestingRepository.findById(folder.id);
            expect(persistedFolder).not.toBeNull();
        });

        it("forbids a concedent officer from deleting a folder it has no access to", async () => {
            // Arrange
            const folder = await createFolder({ name: "Root" });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("Ravenswood Municipality"),
                concedentName: uniqueName("Ravenswood Roads Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                deleteFolderAction({
                    concedentOrganizationId: organizationId,
                    folderId: folder.id,
                }),
            ).rejects.toThrow();
            const persistedFolder =
                await fileManagementTestingRepository.findById(folder.id);
            expect(persistedFolder).not.toBeNull();
        });

        it("does not find a folder id that does not exist", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act / Assert
            await expect(
                deleteFolderAction({
                    concedentOrganizationId: null,
                    folderId: missingFolderId,
                }),
            ).rejects.toThrow();
        });

        it("rejects deleting a folder directly referenced by a public content item", async () => {
            // Arrange
            const folder = await createFolder({
                name: "Root",
                isPublic: true,
            });
            await signInAsSeededSystemModerator();
            await createInternalLinkPublicContentItemAction({
                name: uniqueName("Folder Link"),
                targetType: "folder",
                targetId: folder.id,
                isPublic: "on",
            });

            // Act
            const result = await deleteFolderAction({
                concedentOrganizationId: null,
                folderId: folder.id,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const persistedFolder =
                await fileManagementTestingRepository.findById(folder.id);
            expect(persistedFolder).not.toBeNull();
        });

        it("rejects deleting a folder whose descendant file is referenced by a public content item", async () => {
            // Arrange
            const root = await createFolder({ name: "Root", isPublic: true });
            const child = await createFolder({
                name: "Child",
                parentFolderId: root.id,
                isPublic: true,
            });
            await signInAsSeededSystemModerator();
            const { documentId } = await createPublicImageDocument({
                scopeId: child.id,
            });
            const fileEntryResult = await createFileEntryAction({
                concedentOrganizationId: null,
                documentId,
                name: "report.png",
                parentFolderId: child.id,
            });
            if (!fileEntryResult.isSuccess) {
                throw new Error(
                    "Expected createFileEntryAction to succeed in test setup",
                );
            }
            const { fileEntryId } = fileEntryResult.value;
            const visibilityResult = await changeFileVisibilityAction({
                concedentOrganizationId: null,
                fileEntryId,
                isPublic: true,
            });
            if (!visibilityResult.isSuccess) {
                throw new Error(
                    "Expected changeFileVisibilityAction to succeed in test setup",
                );
            }
            await createInternalLinkPublicContentItemAction({
                name: uniqueName("File Link"),
                targetType: "file",
                targetId: fileEntryId,
                isPublic: undefined,
            });

            // Act
            const result = await deleteFolderAction({
                concedentOrganizationId: null,
                folderId: root.id,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const persistedRoot =
                await fileManagementTestingRepository.findById(root.id);
            expect(persistedRoot).not.toBeNull();
            const persistedFileEntry =
                await fileManagementTestingRepository.findFileEntryByDocumentId(
                    documentId,
                );
            expect(persistedFileEntry).not.toBeNull();
        });

        it("rejects deleting a folder whose descendant folder is referenced by a public content item", async () => {
            // Arrange
            const root = await createFolder({ name: "Root", isPublic: true });
            const child = await createFolder({
                name: "Child",
                parentFolderId: root.id,
                isPublic: true,
            });
            await signInAsSeededSystemModerator();
            await createInternalLinkPublicContentItemAction({
                name: uniqueName("Child Folder Link"),
                targetType: "folder",
                targetId: child.id,
                isPublic: "on",
            });

            // Act
            const result = await deleteFolderAction({
                concedentOrganizationId: null,
                folderId: root.id,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const persistedRoot =
                await fileManagementTestingRepository.findById(root.id);
            expect(persistedRoot).not.toBeNull();
            const persistedChild =
                await fileManagementTestingRepository.findById(child.id);
            expect(persistedChild).not.toBeNull();
        });
    });
});
