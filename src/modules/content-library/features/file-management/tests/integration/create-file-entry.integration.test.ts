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
import { createFileEntryAction } from "../../application/create-file-entry/create-file-entry.action";
import { fileManagementTestingRepository } from "./file-management-testing-repository";
import { createFolder, grantFolderAccess } from "./folder-initial-data-factory";

const missingFolderId = "00000000-0000-7000-8000-000000000000";
const missingDocumentId = "00000000-0000-7000-8000-000000000001";

describe("createFileEntryAction", () => {
    describe("success", () => {
        it("creates a file entry as private even when uploaded into a public folder", async () => {
            // Arrange
            const folder = await createFolder({
                name: "Public folder",
                isPublic: true,
            });
            await signInAsSeededSystemModerator();
            const { documentId } = await createPublicImageDocument({
                scopeId: folder.id,
            });

            // Act
            const result = await createFileEntryAction({
                concedentOrganizationId: null,
                documentId,
                name: "report.png",
                parentFolderId: folder.id,
            });

            // Assert
            expectSuccessResult(result);
            const persistedFileEntry =
                await fileManagementTestingRepository.findFileEntryByDocumentId(
                    documentId,
                );
            expect(persistedFileEntry?.isPublic).toBe(false);
            expect(persistedFileEntry?.parentFolderId).toBe(folder.id);
        });

        it("creates a file entry as a concedent with FolderAccess on the target folder", async () => {
            // Arrange
            const folder = await createFolder({
                name: "Hidden folder",
                isPublic: false,
            });
            const { organizationId } = await createConcedent({
                organizationName: "Elmswood Municipality",
                concedentName: "Elmswood Roads Concedent",
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });
            await grantFolderAccess({ folderId: folder.id, organizationId });
            const { documentId } = await createPublicImageDocument({
                scopeId: folder.id,
            });

            // Act
            const result = await createFileEntryAction({
                concedentOrganizationId: organizationId,
                documentId,
                name: "report.png",
                parentFolderId: folder.id,
            });

            // Assert
            expectSuccessResult(result);
            const persistedFileEntry =
                await fileManagementTestingRepository.findFileEntryByDocumentId(
                    documentId,
                );
            expect(persistedFileEntry?.isPublic).toBe(false);
        });
    });

    describe("failure", () => {
        it("rejects an empty file name", async () => {
            // Arrange
            const folder = await createFolder({ name: "Folder" });
            await signInAsSeededSystemModerator();
            const { documentId } = await createPublicImageDocument({
                scopeId: folder.id,
            });

            // Act
            const result = await createFileEntryAction({
                concedentOrganizationId: null,
                documentId,
                name: "",
                parentFolderId: folder.id,
            });

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });

        it("forbids a concedent from uploading into a folder it has no access to", async () => {
            // Arrange
            const folder = await createFolder({ name: "Inaccessible folder" });
            const { organizationId } = await createConcedent({
                organizationName: "Redcliffe Municipality",
                concedentName: "Redcliffe Roads Concedent",
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });
            const { documentId } = await createPublicImageDocument({
                scopeId: folder.id,
            });

            // Act / Assert
            await expect(
                createFileEntryAction({
                    concedentOrganizationId: organizationId,
                    documentId,
                    name: "report.png",
                    parentFolderId: folder.id,
                }),
            ).rejects.toThrow();
            expect(
                await fileManagementTestingRepository.findFileEntryByDocumentId(
                    documentId,
                ),
            ).toBeNull();
        });

        it("rejects a document whose scope does not match the target folder", async () => {
            // Arrange
            const folder = await createFolder({ name: "Folder" });
            const otherFolder = await createFolder({ name: "Other folder" });
            await signInAsSeededSystemModerator();
            const { documentId } = await createPublicImageDocument({
                scopeId: otherFolder.id,
            });

            // Act
            const result = await createFileEntryAction({
                concedentOrganizationId: null,
                documentId,
                name: "report.png",
                parentFolderId: folder.id,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });

        it("rejects a document id that does not exist", async () => {
            // Arrange
            const folder = await createFolder({ name: "Folder" });
            await signInAsSeededSystemModerator();

            // Act
            const result = await createFileEntryAction({
                concedentOrganizationId: null,
                documentId: missingDocumentId,
                name: "report.png",
                parentFolderId: folder.id,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("does not find a parent folder id that does not exist", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act / Assert
            await expect(
                createFileEntryAction({
                    concedentOrganizationId: null,
                    documentId: missingDocumentId,
                    name: "report.png",
                    parentFolderId: missingFolderId,
                }),
            ).rejects.toThrow();
        });
    });
});
