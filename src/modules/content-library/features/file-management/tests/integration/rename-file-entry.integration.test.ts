import { describe, expect, it } from "vitest";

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
import { createFileEntryAction } from "../../application/create-file-entry/create-file-entry.action";
import { renameFileEntryAction } from "../../application/rename-file-entry/rename-file-entry.action";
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

describe("renameFileEntryAction", () => {
    describe("success", () => {
        it("persists the new name on both the file entry and its document", async () => {
            // Arrange
            const folder = await createFolder({ name: "Folder" });
            await signInAsSeededSystemModerator();
            const { documentId, fileEntryId } = await createFileEntry({
                folderId: folder.id,
                name: "report.png",
            });

            // Act
            const result = await renameFileEntryAction({
                concedentOrganizationId: null,
                fileEntryId,
                name: "renamed-report",
            });

            // Assert
            expectSuccessResult(result);
            const persistedFileEntry =
                await fileManagementTestingRepository.findFileEntryByDocumentId(
                    documentId,
                );
            expect(persistedFileEntry?.name).toBe("renamed-report.png");
            const persistedDocument = await prisma.document.findUnique({
                where: { id: documentId },
            });
            expect(persistedDocument?.name).toBe("renamed-report.png");
            expect(persistedDocument?.extension).toBe("png");
        });

        it("persists the new name for a concedent with access to the parent folder", async () => {
            // Arrange
            const folder = await createFolder({ name: "Folder" });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("Thornfield Municipality"),
                concedentName: uniqueName("Thornfield Roads Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });
            await grantFolderAccess({ folderId: folder.id, organizationId });
            const { documentId, fileEntryId } = await createFileEntry({
                concedentOrganizationId: organizationId,
                folderId: folder.id,
            });

            // Act
            const result = await renameFileEntryAction({
                concedentOrganizationId: organizationId,
                fileEntryId,
                name: "renamed-report",
            });

            // Assert
            expectSuccessResult(result);
            const persistedFileEntry =
                await fileManagementTestingRepository.findFileEntryByDocumentId(
                    documentId,
                );
            expect(persistedFileEntry?.name).toBe("renamed-report.png");
        });
    });

    describe("failure", () => {
        it("rejects an empty file name", async () => {
            // Arrange
            const folder = await createFolder({ name: "Folder" });
            await signInAsSeededSystemModerator();
            const { fileEntryId } = await createFileEntry({
                folderId: folder.id,
            });

            // Act
            const result = await renameFileEntryAction({
                concedentOrganizationId: null,
                fileEntryId,
                name: "",
            });

            // Assert
            expectFailureResult(result, { issuePaths: [["name"]] });
        });

        it("forbids a concedent from renaming a file entry in a folder it has no access to", async () => {
            // Arrange
            const folder = await createFolder({ name: "Folder" });
            await signInAsSeededSystemModerator();
            const { fileEntryId } = await createFileEntry({
                folderId: folder.id,
            });
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("Millbrook Municipality"),
                concedentName: uniqueName("Millbrook Roads Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                renameFileEntryAction({
                    concedentOrganizationId: organizationId,
                    fileEntryId,
                    name: "renamed-report",
                }),
            ).rejects.toThrow();
        });

        it("does not find a file entry id that does not exist", async () => {
            // Arrange
            await signInAsSeededSystemModerator();

            // Act / Assert
            await expect(
                renameFileEntryAction({
                    concedentOrganizationId: null,
                    fileEntryId: missingFileEntryId,
                    name: "renamed-report",
                }),
            ).rejects.toThrow();
        });
    });
});
