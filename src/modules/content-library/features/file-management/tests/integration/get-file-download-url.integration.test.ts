import { describe, expect, it } from "vitest";

import { documentService } from "@/building-blocks/document";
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
import {
    signInAsSeededSystemModerator,
    signOut,
} from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { createFileEntryAction } from "../../application/create-file-entry/create-file-entry.action";
import { getFileDownloadUrlAction } from "../../application/get-file-download-url/get-file-download-url.action";
import { createFolder, grantFolderAccess } from "./folder-initial-data-factory";

const missingFileEntryId = "00000000-0000-7000-8000-000000000002";

describe("getFileDownloadUrlAction", () => {
    describe("success", () => {
        it("returns a presigned download URL for a private file when the caller can manage all folders", async () => {
            // Arrange
            const folder = await createFolder({
                name: uniqueName("Admin download folder"),
                isPublic: false,
            });
            await signInAsSeededSystemModerator();
            const { documentId } = await createPublicImageDocument({
                scopeId: folder.id,
            });
            const createResult = await createFileEntryAction({
                concedentOrganizationId: null,
                documentId,
                name: "confidential.png",
                parentFolderId: folder.id,
            });
            expectSuccessResult(createResult);
            const expectedUrlResult =
                await documentService.createPresignedDownloadUrl(documentId);
            expectSuccessResult(expectedUrlResult);

            // Act
            const result = await getFileDownloadUrlAction({
                concedentOrganizationId: null,
                fileEntryId: createResult.value.fileEntryId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.url).toBe(expectedUrlResult.value.url);
        });

        it("returns a presigned download URL for a private file when the concedent has FolderAccess on the target folder", async () => {
            // Arrange
            const folder = await createFolder({
                name: uniqueName("Concedent download folder"),
                isPublic: false,
            });
            await signInAsSeededSystemModerator();
            const { documentId } = await createPublicImageDocument({
                scopeId: folder.id,
            });
            const createResult = await createFileEntryAction({
                concedentOrganizationId: null,
                documentId,
                name: "report.png",
                parentFolderId: folder.id,
            });
            expectSuccessResult(createResult);
            const expectedUrlResult =
                await documentService.createPresignedDownloadUrl(documentId);
            expectSuccessResult(expectedUrlResult);
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("Download Municipality"),
                concedentName: uniqueName("Download Roads Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });
            await grantFolderAccess({ folderId: folder.id, organizationId });

            // Act
            const result = await getFileDownloadUrlAction({
                concedentOrganizationId: organizationId,
                fileEntryId: createResult.value.fileEntryId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.url).toBe(expectedUrlResult.value.url);
        });
    });

    describe("failure", () => {
        it("returns a not-found result for a file entry id that does not exist", async () => {
            // Arrange
            signOut();

            // Act
            const result = await getFileDownloadUrlAction({
                concedentOrganizationId: null,
                fileEntryId: missingFileEntryId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
        });

        it("forbids a concedent from downloading a private file in a folder it has no access to", async () => {
            // Arrange
            const folder = await createFolder({
                name: uniqueName("Inaccessible download folder"),
                isPublic: false,
            });
            await signInAsSeededSystemModerator();
            const { documentId } = await createPublicImageDocument({
                scopeId: folder.id,
            });
            const createResult = await createFileEntryAction({
                concedentOrganizationId: null,
                documentId,
                name: "report.png",
                parentFolderId: folder.id,
            });
            expectSuccessResult(createResult);
            const { organizationId } = await createConcedent({
                organizationName: uniqueName("No Access Municipality"),
                concedentName: uniqueName("No Access Roads Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                getFileDownloadUrlAction({
                    concedentOrganizationId: organizationId,
                    fileEntryId: createResult.value.fileEntryId,
                }),
            ).rejects.toThrow();
        });
    });
});
