import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    createConcedent,
    createPublicImageDocument,
} from "@/tests/integration/shared-initial-data-factory";
import { signInAsSeededSystemModerator } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { createInternalLinkPublicContentItemAction } from "../../../public-content/application/create-internal-link-public-content-item/create-internal-link-public-content-item.action";
import { changeFileVisibilityAction } from "../../application/change-file-visibility/change-file-visibility.action";
import { createFileEntryAction } from "../../application/create-file-entry/create-file-entry.action";
import { deleteFileEntryAction } from "../../application/delete-file-entry/delete-file-entry.action";
import { FolderType } from "../../domain/folder-type";
import { fileManagementTestingRepository } from "./file-management-testing-repository";
import { createFolder, grantFolderAccess } from "./folder-initial-data-factory";

const missingFileEntryId = "00000000-0000-7000-8000-000000000000";

async function createFileEntry({
    concedentOrganizationId = null,
    folderId,
    name = "report.png",
}: {
    readonly concedentOrganizationId?: string | null;
    readonly folderId: string;
    readonly name?: string;
}) {
    const { documentId } = await createPublicImageDocument({
        scopeId: folderId,
    });
    const result = await createFileEntryAction({
        concedentOrganizationId,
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

describe("deleteFileEntryAction", () => {
    describe("success", () => {
        it("deletes the file entry and its underlying document", async () => {
            // Arrange
            const folder = await createFolder({ name: "Dynamic folder" });
            await signInAsSeededSystemModerator();
            const { documentId, fileEntryId } = await createFileEntry({
                folderId: folder.id,
            });

            // Act
            const result = await deleteFileEntryAction({
                concedentOrganizationId: null,
                fileEntryId,
            });

            // Assert
            expectSuccessResult(result);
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

        it("deletes a file whose parent folder is a system folder", async () => {
            // Arrange
            const folder = await createFolder({
                name: "System folder",
                type: FolderType.system,
                isPublic: true,
            });
            await signInAsSeededSystemModerator();
            const { documentId, fileEntryId } = await createFileEntry({
                folderId: folder.id,
            });

            // Act
            const result = await deleteFileEntryAction({
                concedentOrganizationId: null,
                fileEntryId,
            });

            // Assert
            expectSuccessResult(result);
            const persistedFileEntry =
                await fileManagementTestingRepository.findFileEntryByDocumentId(
                    documentId,
                );
            expect(persistedFileEntry).toBeNull();
        });

        it("deletes a file as a concedent officer with access to its folder", async () => {
            // Arrange
            const folder = await createFolder({ name: "Dynamic folder" });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("Ravensworth Municipality"),
                concedentName: uniqueName("Ravensworth Roads Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });
            await grantFolderAccess({ folderId: folder.id, organizationId });
            const { documentId, fileEntryId } = await createFileEntry({
                concedentOrganizationId: organizationId,
                folderId: folder.id,
            });

            // Act
            const result = await deleteFileEntryAction({
                concedentOrganizationId: organizationId,
                fileEntryId,
            });

            // Assert
            expectSuccessResult(result);
            const persistedFileEntry =
                await fileManagementTestingRepository.findFileEntryByDocumentId(
                    documentId,
                );
            expect(persistedFileEntry).toBeNull();
        });
    });

    describe("failure", () => {
        it("forbids a concedent employee whose role lacks the manage permission", async () => {
            // Arrange
            const folder = await createFolder({ name: "Dynamic folder" });
            await signInAsSeededSystemModerator();
            const { documentId, fileEntryId } = await createFileEntry({
                folderId: folder.id,
            });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("Millbrook Municipality"),
                concedentName: uniqueName("Millbrook Roads Concedent"),
                roles: [authorizationRoleNames.organizationAdministrator],
                signInAsConcedent: true,
            });
            await grantFolderAccess({ folderId: folder.id, organizationId });

            // Act / Assert
            await expect(
                deleteFileEntryAction({
                    concedentOrganizationId: organizationId,
                    fileEntryId,
                }),
            ).rejects.toThrow();
            const persistedFileEntry =
                await fileManagementTestingRepository.findFileEntryByDocumentId(
                    documentId,
                );
            expect(persistedFileEntry).not.toBeNull();
        });

        it("forbids a concedent officer from deleting a file in a folder it has no access to", async () => {
            // Arrange
            const folder = await createFolder({ name: "Dynamic folder" });
            await signInAsSeededSystemModerator();
            const { documentId, fileEntryId } = await createFileEntry({
                folderId: folder.id,
            });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("Ravenswood Municipality"),
                concedentName: uniqueName("Ravenswood Roads Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                deleteFileEntryAction({
                    concedentOrganizationId: organizationId,
                    fileEntryId,
                }),
            ).rejects.toThrow();
            const persistedFileEntry =
                await fileManagementTestingRepository.findFileEntryByDocumentId(
                    documentId,
                );
            expect(persistedFileEntry).not.toBeNull();
        });

        it("does not find a file entry id that does not exist", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act / Assert
            await expect(
                deleteFileEntryAction({
                    concedentOrganizationId: null,
                    fileEntryId: missingFileEntryId,
                }),
            ).rejects.toThrow();
        });

        it("rejects deleting a file referenced by a public content item", async () => {
            // Arrange
            const folder = await createFolder({
                name: "Dynamic folder",
                isPublic: true,
            });
            await signInAsSeededSystemModerator();
            const { documentId, fileEntryId } = await createFileEntry({
                folderId: folder.id,
            });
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
            const result = await deleteFileEntryAction({
                concedentOrganizationId: null,
                fileEntryId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const persistedFileEntry =
                await fileManagementTestingRepository.findFileEntryByDocumentId(
                    documentId,
                );
            expect(persistedFileEntry).not.toBeNull();
        });
    });
});
