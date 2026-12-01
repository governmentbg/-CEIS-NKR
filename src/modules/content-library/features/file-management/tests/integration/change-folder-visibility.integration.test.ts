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
import { changeFolderVisibilityAction } from "../../application/change-folder-visibility/change-folder-visibility.action";
import { createFileEntryAction } from "../../application/create-file-entry/create-file-entry.action";
import { FolderType } from "../../domain/folder-type";
import { fileManagementTestingRepository } from "./file-management-testing-repository";
import { createFolder, grantFolderAccess } from "./folder-initial-data-factory";

const missingFolderId = "00000000-0000-7000-8000-000000000000";

async function createPublicFileEntry({
    folderId,
    name = "report.png",
}: {
    readonly folderId: string;
    readonly name?: string;
}) {
    const { documentId } = await createPublicImageDocument({
        scopeId: folderId,
    });
    const createResult = await createFileEntryAction({
        concedentOrganizationId: null,
        documentId,
        name,
        parentFolderId: folderId,
    });
    if (!createResult.isSuccess) {
        throw new Error(
            "Expected createFileEntryAction to succeed in test setup",
        );
    }
    const visibilityResult = await changeFileVisibilityAction({
        concedentOrganizationId: null,
        fileEntryId: createResult.value.fileEntryId,
        isPublic: true,
    });
    if (!visibilityResult.isSuccess) {
        throw new Error(
            "Expected changeFileVisibilityAction to succeed in test setup",
        );
    }
    return { documentId, fileEntryId: createResult.value.fileEntryId };
}

describe("changeFolderVisibilityAction", () => {
    describe("success", () => {
        it("makes a private folder public without affecting its children", async () => {
            // Arrange
            const folder = await createFolder({
                name: "Root",
                isPublic: false,
            });
            const child = await createFolder({
                name: "Child",
                parentFolderId: folder.id,
                isPublic: false,
            });
            await signInAsSeededSystemModerator();

            // Act
            const result = await changeFolderVisibilityAction({
                concedentOrganizationId: null,
                folderId: folder.id,
                isPublic: true,
            });

            // Assert
            expectSuccessResult(result);
            const persistedFolder =
                await fileManagementTestingRepository.findById(folder.id);
            expect(persistedFolder?.isPublic).toBe(true);
            const persistedChild =
                await fileManagementTestingRepository.findById(child.id);
            expect(persistedChild?.isPublic).toBe(false);
        });

        it("makes a public folder private and cascades to every descendant folder and file", async () => {
            // Arrange
            const root = await createFolder({ name: "Root", isPublic: true });
            const child = await createFolder({
                name: "Child",
                parentFolderId: root.id,
                isPublic: true,
            });
            await signInAsSeededSystemModerator();
            const { documentId } = await createPublicFileEntry({
                folderId: child.id,
            });

            // Act
            const result = await changeFolderVisibilityAction({
                concedentOrganizationId: null,
                folderId: root.id,
                isPublic: false,
            });

            // Assert
            expectSuccessResult(result);
            const persistedRoot =
                await fileManagementTestingRepository.findById(root.id);
            expect(persistedRoot?.isPublic).toBe(false);
            const persistedChild =
                await fileManagementTestingRepository.findById(child.id);
            expect(persistedChild?.isPublic).toBe(false);
            const persistedFileEntry =
                await fileManagementTestingRepository.findFileEntryByDocumentId(
                    documentId,
                );
            expect(persistedFileEntry?.isPublic).toBe(false);
        });

        it("changes visibility of a dynamic folder as a concedent officer with access to it", async () => {
            // Arrange
            const folder = await createFolder({ name: "Root" });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("Fairview Municipality"),
                concedentName: uniqueName("Fairview Roads Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });
            await grantFolderAccess({ folderId: folder.id, organizationId });

            // Act
            const result = await changeFolderVisibilityAction({
                concedentOrganizationId: organizationId,
                folderId: folder.id,
                isPublic: true,
            });

            // Assert
            expectSuccessResult(result);
            const persistedFolder =
                await fileManagementTestingRepository.findById(folder.id);
            expect(persistedFolder?.isPublic).toBe(true);
        });
    });

    describe("failure", () => {
        it("rejects changing the visibility of a system folder", async () => {
            // Arrange
            const folder = await createFolder({
                name: "System Root",
                type: FolderType.system,
                isPublic: true,
            });
            await signInAsSeededSystemModerator();

            // Act
            const result = await changeFolderVisibilityAction({
                concedentOrganizationId: null,
                folderId: folder.id,
                isPublic: false,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const persistedFolder =
                await fileManagementTestingRepository.findById(folder.id);
            expect(persistedFolder?.isPublic).toBe(true);
        });

        it("forbids a concedent employee whose role lacks the manage permission", async () => {
            // Arrange
            const folder = await createFolder({ name: "Root" });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("Oakhaven Municipality"),
                concedentName: uniqueName("Oakhaven Roads Concedent"),
                roles: [authorizationRoleNames.organizationAdministrator],
                signInAsConcedent: true,
            });
            await grantFolderAccess({ folderId: folder.id, organizationId });

            // Act / Assert
            await expect(
                changeFolderVisibilityAction({
                    concedentOrganizationId: organizationId,
                    folderId: folder.id,
                    isPublic: true,
                }),
            ).rejects.toThrow();
            const persistedFolder =
                await fileManagementTestingRepository.findById(folder.id);
            expect(persistedFolder?.isPublic).toBe(false);
        });

        it("forbids a concedent officer from changing visibility for a folder it has no access to", async () => {
            // Arrange
            const folder = await createFolder({ name: "Root" });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("Thornfield Municipality"),
                concedentName: uniqueName("Thornfield Roads Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                changeFolderVisibilityAction({
                    concedentOrganizationId: organizationId,
                    folderId: folder.id,
                    isPublic: true,
                }),
            ).rejects.toThrow();
            const persistedFolder =
                await fileManagementTestingRepository.findById(folder.id);
            expect(persistedFolder?.isPublic).toBe(false);
        });

        it("does not find a folder id that does not exist", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act / Assert
            await expect(
                changeFolderVisibilityAction({
                    concedentOrganizationId: null,
                    folderId: missingFolderId,
                    isPublic: true,
                }),
            ).rejects.toThrow();
        });
    });
});
