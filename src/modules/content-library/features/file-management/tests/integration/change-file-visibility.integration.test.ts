import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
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
import { changeFileVisibilityAction } from "../../application/change-file-visibility/change-file-visibility.action";
import { createFileEntryAction } from "../../application/create-file-entry/create-file-entry.action";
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

describe("changeFileVisibilityAction", () => {
    describe("success", () => {
        it("makes a private file public when the parent folder is public", async () => {
            // Arrange
            const folder = await createFolder({
                name: "Public folder",
                isPublic: true,
            });
            await signInAsSeededSystemModerator();
            const { documentId, fileEntryId } = await createFileEntry({
                folderId: folder.id,
            });

            // Act
            const result = await changeFileVisibilityAction({
                concedentOrganizationId: null,
                fileEntryId,
                isPublic: true,
            });

            // Assert
            expectSuccessResult(result);
            const persistedFileEntry =
                await fileManagementTestingRepository.findFileEntryByDocumentId(
                    documentId,
                );
            expect(persistedFileEntry?.isPublic).toBe(true);
        });

        it("makes a public file private", async () => {
            // Arrange
            const folder = await createFolder({
                name: "Public folder",
                isPublic: true,
            });
            await signInAsSeededSystemModerator();
            const { documentId, fileEntryId } = await createFileEntry({
                folderId: folder.id,
            });
            await changeFileVisibilityAction({
                concedentOrganizationId: null,
                fileEntryId,
                isPublic: true,
            });

            // Act
            const result = await changeFileVisibilityAction({
                concedentOrganizationId: null,
                fileEntryId,
                isPublic: false,
            });

            // Assert
            expectSuccessResult(result);
            const persistedFileEntry =
                await fileManagementTestingRepository.findFileEntryByDocumentId(
                    documentId,
                );
            expect(persistedFileEntry?.isPublic).toBe(false);
        });

        it("changes visibility of a file as a concedent officer with access to its folder", async () => {
            // Arrange
            const folder = await createFolder({
                name: "Public folder",
                isPublic: true,
            });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("Oakhaven Municipality"),
                concedentName: uniqueName("Oakhaven Roads Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });
            await grantFolderAccess({ folderId: folder.id, organizationId });
            const { documentId, fileEntryId } = await createFileEntry({
                concedentOrganizationId: organizationId,
                folderId: folder.id,
            });

            // Act
            const result = await changeFileVisibilityAction({
                concedentOrganizationId: organizationId,
                fileEntryId,
                isPublic: true,
            });

            // Assert
            expectSuccessResult(result);
            const persistedFileEntry =
                await fileManagementTestingRepository.findFileEntryByDocumentId(
                    documentId,
                );
            expect(persistedFileEntry?.isPublic).toBe(true);
        });
    });

    describe("failure", () => {
        it("rejects making a file public when the parent folder is private", async () => {
            // Arrange
            const folder = await createFolder({
                name: "Private folder",
                isPublic: false,
            });
            await signInAsSeededSystemModerator();
            const { documentId, fileEntryId } = await createFileEntry({
                folderId: folder.id,
            });

            // Act
            const result = await changeFileVisibilityAction({
                concedentOrganizationId: null,
                fileEntryId,
                isPublic: true,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const persistedFileEntry =
                await fileManagementTestingRepository.findFileEntryByDocumentId(
                    documentId,
                );
            expect(persistedFileEntry?.isPublic).toBe(false);
        });

        it("forbids a concedent employee whose role lacks the manage permission", async () => {
            // Arrange
            const folder = await createFolder({
                name: "Public folder",
                isPublic: true,
            });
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
                changeFileVisibilityAction({
                    concedentOrganizationId: organizationId,
                    fileEntryId,
                    isPublic: true,
                }),
            ).rejects.toThrow();

            const persistedFileEntry =
                await fileManagementTestingRepository.findFileEntryByDocumentId(
                    documentId,
                );
            expect(persistedFileEntry?.isPublic).toBe(false);
        });

        it("forbids a concedent officer from changing a file's visibility in a folder it has no access to", async () => {
            // Arrange
            const folder = await createFolder({
                name: "Public folder",
                isPublic: true,
            });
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
                changeFileVisibilityAction({
                    concedentOrganizationId: organizationId,
                    fileEntryId,
                    isPublic: true,
                }),
            ).rejects.toThrow();

            const persistedFileEntry =
                await fileManagementTestingRepository.findFileEntryByDocumentId(
                    documentId,
                );
            expect(persistedFileEntry?.isPublic).toBe(false);
        });

        it("does not find a file entry id that does not exist", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act / Assert
            await expect(
                changeFileVisibilityAction({
                    concedentOrganizationId: null,
                    fileEntryId: missingFileEntryId,
                    isPublic: true,
                }),
            ).rejects.toThrow();
        });
    });
});
