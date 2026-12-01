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
import { updateFolderAccessAction } from "../../application/update-folder-access/update-folder-access.action";
import { FolderType } from "../../domain/folder-type";
import { fileManagementTestingRepository } from "./file-management-testing-repository";
import {
    createFolder,
    grantFolderAccess,
    setConcedentRootFolders,
} from "./folder-initial-data-factory";

describe("updateFolderAccessAction", () => {
    describe("success", () => {
        it("grants an organization access to a folder and cascades to every descendant folder", async () => {
            // Arrange
            const root = await createFolder({ name: "Root" });
            const child = await createFolder({
                name: "Child",
                parentFolderId: root.id,
            });
            const grandchild = await createFolder({
                name: "Grandchild",
                parentFolderId: child.id,
            });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("Grant Access Municipality"),
                concedentName: uniqueName("Grant Access Roads Concedent"),
            });
            await signInAsSeededSystemModerator();

            // Act
            const result = await updateFolderAccessAction({
                folderId: root.id,
                organizationIds: [organizationId],
            });

            // Assert
            expectSuccessResult(result);
            expect(
                await fileManagementTestingRepository.findFolderAccess(
                    root.id,
                    organizationId,
                ),
            ).not.toBeNull();
            expect(
                await fileManagementTestingRepository.findFolderAccess(
                    child.id,
                    organizationId,
                ),
            ).not.toBeNull();
            expect(
                await fileManagementTestingRepository.findFolderAccess(
                    grandchild.id,
                    organizationId,
                ),
            ).not.toBeNull();
        });

        it("revokes an organization's access and cascades to descendants, leaving a different organization's access untouched", async () => {
            // Arrange
            const root = await createFolder({ name: "Root" });
            const child = await createFolder({
                name: "Child",
                parentFolderId: root.id,
            });
            const { organizationId: revokedOrganizationId } =
                await createConcedent({
                    organizationName: uniqueName("Revoke Access Municipality"),
                    concedentName: uniqueName("Revoke Access Roads Concedent"),
                });
            const { organizationId: untouchedOrganizationId } =
                await createConcedent({
                    organizationName: uniqueName(
                        "Untouched Access Municipality",
                    ),
                    concedentName: uniqueName(
                        "Untouched Access Roads Concedent",
                    ),
                });
            await grantFolderAccess({
                folderId: root.id,
                organizationId: revokedOrganizationId,
            });
            await grantFolderAccess({
                folderId: child.id,
                organizationId: revokedOrganizationId,
            });
            await grantFolderAccess({
                folderId: child.id,
                organizationId: untouchedOrganizationId,
            });
            await signInAsSeededSystemModerator();

            // Act
            const result = await updateFolderAccessAction({
                folderId: root.id,
                organizationIds: [],
            });

            // Assert
            expectSuccessResult(result);
            expect(
                await fileManagementTestingRepository.findFolderAccess(
                    root.id,
                    revokedOrganizationId,
                ),
            ).toBeNull();
            expect(
                await fileManagementTestingRepository.findFolderAccess(
                    child.id,
                    revokedOrganizationId,
                ),
            ).toBeNull();
            expect(
                await fileManagementTestingRepository.findFolderAccess(
                    child.id,
                    untouchedOrganizationId,
                ),
            ).not.toBeNull();
        });

        it("does nothing when the submitted organizations match current access", async () => {
            // Arrange
            const root = await createFolder({ name: "Root" });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("No Op Access Municipality"),
                concedentName: uniqueName("No Op Access Roads Concedent"),
            });
            await grantFolderAccess({ folderId: root.id, organizationId });
            await signInAsSeededSystemModerator();

            // Act
            const result = await updateFolderAccessAction({
                folderId: root.id,
                organizationIds: [organizationId],
            });

            // Assert
            expectSuccessResult(result);
            expect(
                await fileManagementTestingRepository.findFolderAccess(
                    root.id,
                    organizationId,
                ),
            ).not.toBeNull();
        });

        it("registers a concedent root folder entry when granting access to a root-level folder for the first time", async () => {
            // Arrange
            const root = await createFolder({ name: "Root" });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("New Root Entry Municipality"),
                concedentName: uniqueName("New Root Entry Roads Concedent"),
            });
            await signInAsSeededSystemModerator();

            // Act
            const result = await updateFolderAccessAction({
                folderId: root.id,
                organizationIds: [organizationId],
            });

            // Assert
            expectSuccessResult(result);
            const concedentRootFolders =
                await fileManagementTestingRepository.findConcedentRootFolders(
                    organizationId,
                );
            expect(
                concedentRootFolders?.folderEntries.map(
                    (entry) => entry.folderId,
                ),
            ).toContain(root.id);
        });

        it("adds a root folder entry alongside an organization's existing root folders", async () => {
            // Arrange
            const existingRoot = await createFolder({ name: "Existing Root" });
            const newRoot = await createFolder({ name: "New Root" });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName(
                    "Additional Root Entry Municipality",
                ),
                concedentName: uniqueName(
                    "Additional Root Entry Roads Concedent",
                ),
            });
            await setConcedentRootFolders({
                concedentOrganizationId: organizationId,
                folderIds: [existingRoot.id],
            });
            await signInAsSeededSystemModerator();

            // Act
            const result = await updateFolderAccessAction({
                folderId: newRoot.id,
                organizationIds: [organizationId],
            });

            // Assert
            expectSuccessResult(result);
            const concedentRootFolders =
                await fileManagementTestingRepository.findConcedentRootFolders(
                    organizationId,
                );
            const rootFolderIds = concedentRootFolders?.folderEntries.map(
                (entry) => entry.folderId,
            );
            expect(rootFolderIds).toContain(existingRoot.id);
            expect(rootFolderIds).toContain(newRoot.id);
        });

        it("does not duplicate a root folder entry that already exists for the organization", async () => {
            // Arrange
            const root = await createFolder({ name: "Root" });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName(
                    "Existing Root Entry Municipality",
                ),
                concedentName: uniqueName(
                    "Existing Root Entry Roads Concedent",
                ),
            });
            await setConcedentRootFolders({
                concedentOrganizationId: organizationId,
                folderIds: [root.id],
            });
            await signInAsSeededSystemModerator();

            // Act
            const result = await updateFolderAccessAction({
                folderId: root.id,
                organizationIds: [organizationId],
            });

            // Assert
            expectSuccessResult(result);
            const concedentRootFolders =
                await fileManagementTestingRepository.findConcedentRootFolders(
                    organizationId,
                );
            expect(
                concedentRootFolders?.folderEntries.filter(
                    (entry) => entry.folderId === root.id,
                ),
            ).toHaveLength(1);
        });

        it("registers a root folder entry when granting access to a nested folder whose parent the organization cannot see", async () => {
            // Arrange
            const root = await createFolder({ name: "Root" });
            const child = await createFolder({
                name: "Child",
                parentFolderId: root.id,
            });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("Nested Grant Municipality"),
                concedentName: uniqueName("Nested Grant Roads Concedent"),
            });
            await signInAsSeededSystemModerator();

            // Act
            const result = await updateFolderAccessAction({
                folderId: child.id,
                organizationIds: [organizationId],
            });

            // Assert
            expectSuccessResult(result);
            const concedentRootFolders =
                await fileManagementTestingRepository.findConcedentRootFolders(
                    organizationId,
                );
            expect(
                concedentRootFolders?.folderEntries.map(
                    (entry) => entry.folderId,
                ),
            ).toContain(child.id);
        });

        it("does not register a root folder entry when granting access to a nested folder whose parent the organization can already see", async () => {
            // Arrange
            const root = await createFolder({ name: "Root" });
            const child = await createFolder({
                name: "Child",
                parentFolderId: root.id,
            });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName(
                    "Reachable Nested Grant Municipality",
                ),
                concedentName: uniqueName(
                    "Reachable Nested Grant Roads Concedent",
                ),
            });
            await grantFolderAccess({ folderId: root.id, organizationId });
            await setConcedentRootFolders({
                concedentOrganizationId: organizationId,
                folderIds: [root.id],
            });
            await signInAsSeededSystemModerator();

            // Act
            const result = await updateFolderAccessAction({
                folderId: child.id,
                organizationIds: [organizationId],
            });

            // Assert
            expectSuccessResult(result);
            expect(
                await fileManagementTestingRepository.findFolderAccess(
                    child.id,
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
                ),
            ).not.toContain(child.id);
        });

        it("removes a descendant's stale root folder entry when the organization gains access to an ancestor that now reaches it", async () => {
            // Arrange
            const root = await createFolder({ name: "Root" });
            const child = await createFolder({
                name: "Child",
                parentFolderId: root.id,
            });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName(
                    "Superseded Root Entry Municipality",
                ),
                concedentName: uniqueName(
                    "Superseded Root Entry Roads Concedent",
                ),
            });
            await grantFolderAccess({ folderId: child.id, organizationId });
            await setConcedentRootFolders({
                concedentOrganizationId: organizationId,
                folderIds: [child.id],
            });
            await signInAsSeededSystemModerator();

            // Act
            const result = await updateFolderAccessAction({
                folderId: root.id,
                organizationIds: [organizationId],
            });

            // Assert
            expectSuccessResult(result);
            const concedentRootFolders =
                await fileManagementTestingRepository.findConcedentRootFolders(
                    organizationId,
                );
            const rootFolderIds = concedentRootFolders?.folderEntries.map(
                (entry) => entry.folderId,
            );
            expect(rootFolderIds).toContain(root.id);
            expect(rootFolderIds).not.toContain(child.id);
        });

        it("removes the concedent root folder entry when revoking access to a root-level folder", async () => {
            // Arrange
            const root = await createFolder({ name: "Root" });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("Remove Root Entry Municipality"),
                concedentName: uniqueName("Remove Root Entry Roads Concedent"),
            });
            await grantFolderAccess({ folderId: root.id, organizationId });
            await setConcedentRootFolders({
                concedentOrganizationId: organizationId,
                folderIds: [root.id],
            });
            await signInAsSeededSystemModerator();

            // Act
            const result = await updateFolderAccessAction({
                folderId: root.id,
                organizationIds: [],
            });

            // Assert
            expectSuccessResult(result);
            const concedentRootFolders =
                await fileManagementTestingRepository.findConcedentRootFolders(
                    organizationId,
                );
            expect(
                concedentRootFolders?.folderEntries.map(
                    (entry) => entry.folderId,
                ) ?? [],
            ).not.toContain(root.id);
        });

        it("does not fail when revoking access to a root-level folder that was never registered as a root folder", async () => {
            // Arrange
            const root = await createFolder({ name: "Root" });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("No Root Entry Municipality"),
                concedentName: uniqueName("No Root Entry Roads Concedent"),
            });
            await grantFolderAccess({ folderId: root.id, organizationId });
            await signInAsSeededSystemModerator();

            // Act
            const result = await updateFolderAccessAction({
                folderId: root.id,
                organizationIds: [],
            });

            // Assert
            expectSuccessResult(result);
            expect(
                await fileManagementTestingRepository.findFolderAccess(
                    root.id,
                    organizationId,
                ),
            ).toBeNull();
        });

        it("leaves an organization's root folder entries untouched when revoking access to a nested folder", async () => {
            // Arrange
            const root = await createFolder({ name: "Root" });
            const child = await createFolder({
                name: "Child",
                parentFolderId: root.id,
            });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("Nested Revoke Municipality"),
                concedentName: uniqueName("Nested Revoke Roads Concedent"),
            });
            await grantFolderAccess({ folderId: child.id, organizationId });
            await setConcedentRootFolders({
                concedentOrganizationId: organizationId,
                folderIds: [root.id],
            });
            await signInAsSeededSystemModerator();

            // Act
            const result = await updateFolderAccessAction({
                folderId: child.id,
                organizationIds: [],
            });

            // Assert
            expectSuccessResult(result);
            const concedentRootFolders =
                await fileManagementTestingRepository.findConcedentRootFolders(
                    organizationId,
                );
            expect(
                concedentRootFolders?.folderEntries.map(
                    (entry) => entry.folderId,
                ),
            ).toContain(root.id);
        });

        it("removes a root folder entry when revoking access to a nested folder that was the organization's own entry point", async () => {
            // Arrange
            const root = await createFolder({ name: "Root" });
            const child = await createFolder({
                name: "Child",
                parentFolderId: root.id,
            });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName(
                    "Remove Nested Entry Municipality",
                ),
                concedentName: uniqueName(
                    "Remove Nested Entry Roads Concedent",
                ),
            });
            await grantFolderAccess({ folderId: child.id, organizationId });
            await setConcedentRootFolders({
                concedentOrganizationId: organizationId,
                folderIds: [child.id],
            });
            await signInAsSeededSystemModerator();

            // Act
            const result = await updateFolderAccessAction({
                folderId: child.id,
                organizationIds: [],
            });

            // Assert
            expectSuccessResult(result);
            const concedentRootFolders =
                await fileManagementTestingRepository.findConcedentRootFolders(
                    organizationId,
                );
            expect(
                concedentRootFolders?.folderEntries.map(
                    (entry) => entry.folderId,
                ) ?? [],
            ).not.toContain(child.id);
        });
    });

    describe("failure", () => {
        it("rejects a system folder", async () => {
            // Arrange
            const folder = await createFolder({
                name: "System Root",
                type: FolderType.system,
            });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("System Folder Municipality"),
                concedentName: uniqueName("System Folder Roads Concedent"),
            });
            await signInAsSeededSystemModerator();

            // Act
            const result = await updateFolderAccessAction({
                folderId: folder.id,
                organizationIds: [organizationId],
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(
                await fileManagementTestingRepository.findFolderAccess(
                    folder.id,
                    organizationId,
                ),
            ).toBeNull();
        });

        it("rejects revoking an organization's access when its parent folder still grants access", async () => {
            // Arrange
            const root = await createFolder({ name: "Root" });
            const child = await createFolder({
                name: "Child",
                parentFolderId: root.id,
            });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName(
                    "Parent Locked Access Municipality",
                ),
                concedentName: uniqueName(
                    "Parent Locked Access Roads Concedent",
                ),
            });
            await grantFolderAccess({ folderId: root.id, organizationId });
            await grantFolderAccess({ folderId: child.id, organizationId });
            await signInAsSeededSystemModerator();

            // Act
            const result = await updateFolderAccessAction({
                folderId: child.id,
                organizationIds: [],
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(
                await fileManagementTestingRepository.findFolderAccess(
                    child.id,
                    organizationId,
                ),
            ).not.toBeNull();
        });

        it("forbids a concedent officer from managing access even for a folder it has access to", async () => {
            // Arrange
            const folder = await createFolder({ name: "Root" });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("Forbidden Access Municipality"),
                concedentName: uniqueName("Forbidden Access Roads Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });
            await grantFolderAccess({ folderId: folder.id, organizationId });

            // Act / Assert
            await expect(
                updateFolderAccessAction({
                    folderId: folder.id,
                    organizationIds: [],
                }),
            ).rejects.toThrow();
        });
    });
});
