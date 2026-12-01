import { describe, expect, it } from "vitest";

import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { createConcedent } from "@/tests/integration/shared-initial-data-factory";
import { signInAsSeededSystemModerator } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { renameFolderAction } from "../../application/rename-folder/rename-folder.action";
import { FolderType } from "../../domain/folder-type";
import { fileManagementTestingRepository } from "./file-management-testing-repository";
import { createFolder, grantFolderAccess } from "./folder-initial-data-factory";

const missingFolderId = "00000000-0000-7000-8000-000000000000";

describe("renameFolderAction", () => {
    describe("success", () => {
        it("persists the new name as a system administrator", async () => {
            // Arrange
            const folder = await createFolder({ name: "Old Name" });
            await signInAsSeededSystemModerator();

            // Act
            const result = await renameFolderAction({
                concedentOrganizationId: null,
                folderId: folder.id,
                name: "New Name",
            });

            // Assert
            expectSuccessResult(result);
            const persistedFolder =
                await fileManagementTestingRepository.findById(folder.id);
            expect(persistedFolder?.name).toBe("New Name");
        });

        it("persists the new name for a concedent with access to the folder", async () => {
            // Arrange
            const folder = await createFolder({ name: "Old Name" });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("Fernbrook Municipality"),
                concedentName: uniqueName("Fernbrook Roads Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });
            await grantFolderAccess({ folderId: folder.id, organizationId });

            // Act
            const result = await renameFolderAction({
                concedentOrganizationId: organizationId,
                folderId: folder.id,
                name: "New Name",
            });

            // Assert
            expectSuccessResult(result);
            const persistedFolder =
                await fileManagementTestingRepository.findById(folder.id);
            expect(persistedFolder?.name).toBe("New Name");
        });
    });

    describe("failure", () => {
        it("rejects an empty folder name", async () => {
            // Arrange
            const folder = await createFolder({ name: "Old Name" });
            await signInAsSeededSystemModerator();

            // Act
            const result = await renameFolderAction({
                concedentOrganizationId: null,
                folderId: folder.id,
                name: "",
            });

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });

        it("rejects renaming a system folder", async () => {
            // Arrange
            const folder = await createFolder({
                name: "System Root",
                type: FolderType.system,
            });
            await signInAsSeededSystemModerator();

            // Act
            const result = await renameFolderAction({
                concedentOrganizationId: null,
                folderId: folder.id,
                name: "New Name",
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const persistedFolder =
                await fileManagementTestingRepository.findById(folder.id);
            expect(persistedFolder?.name).toBe("System Root");
        });

        it("forbids a concedent employee whose role lacks the manage permission", async () => {
            // Arrange
            const folder = await createFolder({ name: "Old Name" });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("Ashgrove Municipality"),
                concedentName: uniqueName("Ashgrove Roads Concedent"),
                roles: [authorizationRoleNames.organizationAdministrator],
                signInAsConcedent: true,
            });
            await grantFolderAccess({ folderId: folder.id, organizationId });

            // Act / Assert
            await expect(
                renameFolderAction({
                    concedentOrganizationId: organizationId,
                    folderId: folder.id,
                    name: "New Name",
                }),
            ).rejects.toThrow();
        });

        it("forbids a concedent from renaming a folder it has no access to", async () => {
            // Arrange
            const folder = await createFolder({ name: "Old Name" });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("Ravenswood Municipality"),
                concedentName: uniqueName("Ravenswood Roads Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                renameFolderAction({
                    concedentOrganizationId: organizationId,
                    folderId: folder.id,
                    name: "New Name",
                }),
            ).rejects.toThrow();
            const persistedFolder =
                await fileManagementTestingRepository.findById(folder.id);
            expect(persistedFolder?.name).toBe("Old Name");
        });

        it("does not find a folder id that does not exist", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act / Assert
            await expect(
                renameFolderAction({
                    concedentOrganizationId: null,
                    folderId: missingFolderId,
                    name: "New Name",
                }),
            ).rejects.toThrow();
        });
    });
});
