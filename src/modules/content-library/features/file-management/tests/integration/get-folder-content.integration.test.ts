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
import {
    findSeededMunicipalConcessionsRootFolder,
    findSeededStateConcessionsRootFolder,
} from "@/tests/integration/test-repository";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { createInternalLinkPublicContentItemAction } from "../../../public-content/application/create-internal-link-public-content-item/create-internal-link-public-content-item.action";
import { changeFileVisibilityAction } from "../../application/change-file-visibility/change-file-visibility.action";
import { createFileEntryAction } from "../../application/create-file-entry/create-file-entry.action";
import { getFolderContent } from "../../application/get-folder-content/get-folder-content";
import {
    createFolder,
    grantFolderAccess,
    setConcedentRootFolders,
} from "./folder-initial-data-factory";

const missingFolderId = "00000000-0000-7000-8000-000000000000";

describe("getFolderContent", () => {
    describe("success", () => {
        it("lists every root folder for a system administrator", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const rootFolder = await createFolder({
                name: "Admin root folder",
            });
            const systemStateConcessionsFolder =
                await findSeededStateConcessionsRootFolder();
            const systemMunicipalConcessionsFolder =
                await findSeededMunicipalConcessionsRootFolder();

            // Act
            const result = await getFolderContent({
                concedentOrganizationId: null,
                parentFolderId: null,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.currentFolder).toBeNull();
            expect(result.value.folders.map((folder) => folder.id)).toContain(
                rootFolder.id,
            );
            expect(result.value.folders.map((folder) => folder.id)).toContain(
                systemStateConcessionsFolder.id,
            );
            expect(result.value.folders.map((folder) => folder.id)).toContain(
                systemMunicipalConcessionsFolder.id,
            );
        });

        it("drills into a nested folder as a system administrator", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const parentFolder = await createFolder({ name: "Parent" });
            const childFolder = await createFolder({
                name: "Child",
                parentFolderId: parentFolder.id,
            });

            // Act
            const result = await getFolderContent({
                concedentOrganizationId: null,
                parentFolderId: parentFolder.id,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.currentFolder?.id).toBe(parentFolder.id);
            expect(result.value.path).toEqual([]);
            expect(result.value.folders.map((folder) => folder.id)).toEqual([
                childFolder.id,
            ]);
        });

        it("lists only the concedent's own accessible root folders", async () => {
            // Arrange
            const adminOnlyFolder = await createFolder({
                name: "Admin-only root",
            });
            const concedentRootFolder = await createFolder({
                name: "Concedent root",
            });
            const unauthorizedRootFolder = await createFolder({
                name: "Unauthorized root",
            });
            const { organizationId } = await createConcedent({
                organizationName: "Fernbrook Municipality",
                concedentName: "Fernbrook Roads Concedent",
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });
            await grantFolderAccess({
                folderId: concedentRootFolder.id,
                organizationId,
            });
            await setConcedentRootFolders({
                concedentOrganizationId: organizationId,
                folderIds: [concedentRootFolder.id, unauthorizedRootFolder.id],
            });

            // Act
            const result = await getFolderContent({
                concedentOrganizationId: organizationId,
                parentFolderId: null,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.folders.map((folder) => folder.id)).toEqual([
                concedentRootFolder.id,
            ]);
            expect(
                result.value.folders.some(
                    (folder) => folder.id === adminOnlyFolder.id,
                ),
            ).toBe(false);
            expect(
                result.value.folders.some(
                    (folder) => folder.id === unauthorizedRootFolder.id,
                ),
            ).toBe(false);
        });

        it("stops the visible path at the closest ancestor without a direct grant", async () => {
            // Arrange
            const rootFolder = await createFolder({ name: "Root" });
            const childFolder = await createFolder({
                name: "Child",
                parentFolderId: rootFolder.id,
            });
            const grandchildFolder = await createFolder({
                name: "Grandchild",
                parentFolderId: childFolder.id,
            });
            const { organizationId } = await createConcedent({
                organizationName: "Ashgrove Municipality",
                concedentName: "Ashgrove Roads Concedent",
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });
            await grantFolderAccess({
                folderId: grandchildFolder.id,
                organizationId,
            });
            await grantFolderAccess({
                folderId: childFolder.id,
                organizationId,
            });

            // Act
            const result = await getFolderContent({
                concedentOrganizationId: organizationId,
                parentFolderId: grandchildFolder.id,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.currentFolder?.id).toBe(grandchildFolder.id);
            expect(result.value.path.map((folder) => folder.id)).toEqual([
                childFolder.id,
            ]);
        });

        it("includes the root folder in the path when every ancestor up to it has a direct grant", async () => {
            // Arrange
            const rootFolder = await createFolder({ name: "Root" });
            const childFolder = await createFolder({
                name: "Child",
                parentFolderId: rootFolder.id,
            });
            const grandchildFolder = await createFolder({
                name: "Grandchild",
                parentFolderId: childFolder.id,
            });
            const { organizationId } = await createConcedent({
                organizationName: "Brackenfield Municipality",
                concedentName: "Brackenfield Roads Concedent",
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });
            await grantFolderAccess({
                folderId: grandchildFolder.id,
                organizationId,
            });
            await grantFolderAccess({
                folderId: childFolder.id,
                organizationId,
            });
            await grantFolderAccess({
                folderId: rootFolder.id,
                organizationId,
            });

            // Act
            const result = await getFolderContent({
                concedentOrganizationId: organizationId,
                parentFolderId: grandchildFolder.id,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.currentFolder?.id).toBe(grandchildFolder.id);
            expect(result.value.path.map((folder) => folder.id)).toEqual([
                rootFolder.id,
                childFolder.id,
            ]);
        });

        it("flags a folder as referenced when a public content item links to it directly", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const parentFolder = await createFolder({ name: "Parent" });
            const childFolder = await createFolder({
                name: "Child",
                parentFolderId: parentFolder.id,
                isPublic: true,
            });
            await createInternalLinkPublicContentItemAction({
                name: uniqueName("Folder Link"),
                targetType: "folder",
                targetId: childFolder.id,
                isPublic: "on",
            });

            // Act
            const result = await getFolderContent({
                concedentOrganizationId: null,
                parentFolderId: parentFolder.id,
            });

            // Assert
            expectSuccessResult(result);
            const listedChild = result.value.folders.find(
                (folder) => folder.id === childFolder.id,
            );
            expect(listedChild?.isReferencedByPublicContent).toBe(true);
        });

        it("flags a file as referenced when a public content item links to it directly", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const folder = await createFolder({
                name: "Parent",
                isPublic: true,
            });
            const { documentId } = await createPublicImageDocument({
                scopeId: folder.id,
            });
            const fileEntryResult = await createFileEntryAction({
                concedentOrganizationId: null,
                documentId,
                name: "report.png",
                parentFolderId: folder.id,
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
            const result = await getFolderContent({
                concedentOrganizationId: null,
                parentFolderId: folder.id,
            });

            // Assert
            expectSuccessResult(result);
            const listedFile = result.value.files.find(
                (file) => file.id === fileEntryId,
            );
            expect(listedFile?.isReferencedByPublicContent).toBe(true);
        });

        it("does not flag a folder that no public content item references", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const parentFolder = await createFolder({ name: "Parent" });
            const childFolder = await createFolder({
                name: "Child",
                parentFolderId: parentFolder.id,
            });

            // Act
            const result = await getFolderContent({
                concedentOrganizationId: null,
                parentFolderId: parentFolder.id,
            });

            // Assert
            expectSuccessResult(result);
            const listedChild = result.value.folders.find(
                (folder) => folder.id === childFolder.id,
            );
            expect(listedChild?.isReferencedByPublicContent).toBe(false);
        });
    });

    describe("failure", () => {
        it("does not find a folder the concedent has no access to", async () => {
            // Arrange
            const inaccessibleFolder = await createFolder({
                name: "Inaccessible",
            });
            const { organizationId } = await createConcedent({
                organizationName: "Thornwood Municipality",
                concedentName: "Thornwood Roads Concedent",
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act
            const result = await getFolderContent({
                concedentOrganizationId: organizationId,
                parentFolderId: inaccessibleFolder.id,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });

        it("denies access to a descendant folder without a direct grant of its own, even when a distant ancestor has one", async () => {
            // Arrange
            const rootFolder = await createFolder({ name: "Root" });
            const childFolder = await createFolder({
                name: "Child",
                parentFolderId: rootFolder.id,
            });
            const grandchildFolder = await createFolder({
                name: "Grandchild",
                parentFolderId: childFolder.id,
            });
            const { organizationId } = await createConcedent({
                organizationName: "Millgate Municipality",
                concedentName: "Millgate Roads Concedent",
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });
            await grantFolderAccess({
                folderId: rootFolder.id,
                organizationId,
            });

            // Act
            const result = await getFolderContent({
                concedentOrganizationId: organizationId,
                parentFolderId: grandchildFolder.id,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });

        it("does not find a parent folder id that does not exist", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act
            const result = await getFolderContent({
                concedentOrganizationId: null,
                parentFolderId: missingFolderId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });
    });
});
