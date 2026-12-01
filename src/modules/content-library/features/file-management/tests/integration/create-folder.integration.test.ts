import { describe, expect, it } from "vitest";

import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { createConcedent } from "@/tests/integration/shared-initial-data-factory";
import { signInAsSeededSystemModerator } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { createFolderAction } from "../../application/create-folder/create-folder.action";
import { fileManagementTestingRepository } from "./file-management-testing-repository";
import { createFolder, grantFolderAccess } from "./folder-initial-data-factory";

const missingFolderId = "00000000-0000-7000-8000-000000000000";

describe("createFolderAction", () => {
    describe("success", () => {
        it("creates a root folder as a system administrator with no access side effects", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act
            const result = await createFolderAction({
                concedentOrganizationId: null,
                name: "Admin created folder",
                parentFolderId: null,
            });

            // Assert
            expectSuccessResult(result);
            const persistedFolder =
                await fileManagementTestingRepository.findById(
                    result.value.folderId,
                );
            expect(persistedFolder?.isPublic).toBe(false);
            expect(persistedFolder?.type).toBe("dynamic");
        });

        it("creates a nested folder as private under a public parent", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const parentFolder = await createFolder({
                name: "Public parent",
                isPublic: true,
            });

            // Act
            const result = await createFolderAction({
                concedentOrganizationId: null,
                name: "Child of public parent",
                parentFolderId: parentFolder.id,
            });

            // Assert
            expectSuccessResult(result);
            const persistedFolder =
                await fileManagementTestingRepository.findById(
                    result.value.folderId,
                );
            expect(persistedFolder?.isPublic).toBe(false);
        });

        it("creates a nested folder as private under a hidden parent", async () => {
            // Arrange
            await signInAsSeededSystemModerator();
            const parentFolder = await createFolder({
                name: "Hidden parent",
                isPublic: false,
            });

            // Act
            const result = await createFolderAction({
                concedentOrganizationId: null,
                name: "Child of hidden parent",
                parentFolderId: parentFolder.id,
            });

            // Assert
            expectSuccessResult(result);
            const persistedFolder =
                await fileManagementTestingRepository.findById(
                    result.value.folderId,
                );
            expect(persistedFolder?.isPublic).toBe(false);
        });

        it("grants FolderAccess to every organization with access to the parent, not only the creating concedent", async () => {
            // Arrange
            const parentFolder = await createFolder({ name: "Shared parent" });
            const { organizationId: otherOrganizationId } =
                await createConcedent({
                    organizationName: uniqueName("Fairview Municipality"),
                    concedentName: uniqueName("Fairview Roads Concedent"),
                });
            const { organizationId: creatingOrganizationId } =
                await createConcedent({
                    organizationName: uniqueName("Brightwater Municipality"),
                    concedentName: uniqueName("Brightwater Roads Concedent"),
                    roles: [authorizationRoleNames.organizationOfficer],
                    signInAsConcedent: true,
                });
            await grantFolderAccess({
                folderId: parentFolder.id,
                organizationId: creatingOrganizationId,
            });
            await grantFolderAccess({
                folderId: parentFolder.id,
                organizationId: otherOrganizationId,
            });

            // Act
            const result = await createFolderAction({
                concedentOrganizationId: creatingOrganizationId,
                name: "Inherited access child",
                parentFolderId: parentFolder.id,
            });

            // Assert
            expectSuccessResult(result);
            const { folderId } = result.value;
            expect(
                await fileManagementTestingRepository.findFolderAccess(
                    folderId,
                    creatingOrganizationId,
                ),
            ).not.toBeNull();
            expect(
                await fileManagementTestingRepository.findFolderAccess(
                    folderId,
                    otherOrganizationId,
                ),
            ).not.toBeNull();
        });

        it("grants FolderAccess but does not register a concedent root folder when creating a nested folder", async () => {
            // Arrange
            const parentFolder = await createFolder({ name: "Parent" });
            const { organizationId } = await createConcedent({
                organizationName: "Ashcombe Municipality",
                concedentName: "Ashcombe Roads Concedent",
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });
            await grantFolderAccess({
                folderId: parentFolder.id,
                organizationId,
            });

            // Act
            const result = await createFolderAction({
                concedentOrganizationId: organizationId,
                name: "Concedent nested folder",
                parentFolderId: parentFolder.id,
            });

            // Assert
            expectSuccessResult(result);
            const { folderId } = result.value;
            expect(
                await fileManagementTestingRepository.findFolderAccess(
                    folderId,
                    organizationId,
                ),
            ).not.toBeNull();
            const concedentRootFolders =
                await fileManagementTestingRepository.findConcedentRootFolders(
                    organizationId,
                );
            expect(
                concedentRootFolders?.folderEntries.map(
                    (entry) => entry.folderId,
                ) ?? [],
            ).not.toContain(folderId);
        });
    });

    describe("failure", () => {
        it("rejects an empty folder name", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act
            const result = await createFolderAction({
                concedentOrganizationId: null,
                name: "",
                parentFolderId: null,
            });

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });

        it("rejects a concedent creating a root folder without registering it", async () => {
            // Arrange
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("Rosemont Municipality"),
                concedentName: uniqueName("Rosemont Roads Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });
            const rootFoldersBefore =
                await fileManagementTestingRepository.findConcedentRootFolders(
                    organizationId,
                );

            // Act
            const result = await createFolderAction({
                concedentOrganizationId: organizationId,
                name: "Concedent root folder",
                parentFolderId: null,
            });

            // Assert
            expectFailureResult(result, { issuePaths: [["parentFolderId"]] });
            const rootFoldersAfter =
                await fileManagementTestingRepository.findConcedentRootFolders(
                    organizationId,
                );
            expect(rootFoldersAfter?.folderEntries.length).toBe(
                rootFoldersBefore?.folderEntries.length,
            );
        });

        it("forbids a concedent employee whose role lacks the manage permission", async () => {
            // Arrange
            const parentFolder = await createFolder({ name: "Parent" });
            const { organizationId } = await createConcedent({
                organizationName: "Wintercroft Municipality",
                concedentName: "Wintercroft Roads Concedent",
                roles: [authorizationRoleNames.organizationAdministrator],
                signInAsConcedent: true,
            });
            await grantFolderAccess({
                folderId: parentFolder.id,
                organizationId,
            });

            // Act / Assert
            await expect(
                createFolderAction({
                    concedentOrganizationId: organizationId,
                    name: "Should not be created",
                    parentFolderId: parentFolder.id,
                }),
            ).rejects.toThrow();
        });

        it("forbids a concedent from creating a child folder under a parent it has no access to", async () => {
            // Arrange
            const parentFolder = await createFolder({
                name: "Inaccessible parent",
            });
            const { organizationId } = await createConcedent({
                organizationName: "Dunmore Municipality",
                concedentName: "Dunmore Roads Concedent",
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                createFolderAction({
                    concedentOrganizationId: organizationId,
                    name: "Should not be created",
                    parentFolderId: parentFolder.id,
                }),
            ).rejects.toThrow();
            expect(
                await fileManagementTestingRepository.findByParentFolderIdAndName(
                    parentFolder.id,
                    "Should not be created",
                ),
            ).toBeNull();
        });

        it("does not find a parent folder id that does not exist", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act / Assert
            await expect(
                createFolderAction({
                    concedentOrganizationId: null,
                    name: "Orphan folder",
                    parentFolderId: missingFolderId,
                }),
            ).rejects.toThrow();
        });
    });
});
