import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const {
    canManageFolderByIdMock,
    findFileEntryByIdMock,
    createPresignedDownloadUrlMock,
} = vi.hoisted(() => ({
    canManageFolderByIdMock: vi.fn(),
    findFileEntryByIdMock: vi.fn(),
    createPresignedDownloadUrlMock: vi.fn(),
}));

vi.mock("@/building-blocks/document", () => ({
    documentService: {
        createPresignedDownloadUrl: createPresignedDownloadUrlMock,
    },
}));

vi.mock("../../folder-authorization-service", () => ({
    folderAuthorizationService: {
        canManageFolderById: canManageFolderByIdMock,
    },
}));

vi.mock("../../infrastructure/file-entry-repository", () => ({
    fileEntryRepository: {
        findById: findFileEntryByIdMock,
    },
}));

import { getFileDownloadUrlAction } from "../../application/get-file-download-url/get-file-download-url.action";

const concedentOrganizationId = createUuid();
const fileEntryId = createUuid();
const parentFolderId = createUuid();
const documentId = createUuid();
const downloadUrl = "https://storage.example.test/annex.pdf?sig=abc";

function buildFileEntry(isPublic: boolean) {
    return { id: fileEntryId, parentFolderId, documentId, isPublic };
}

beforeEach(() => {
    vi.clearAllMocks();
    canManageFolderByIdMock.mockResolvedValue({ id: parentFolderId });
    createPresignedDownloadUrlMock.mockResolvedValue(
        success({ url: downloadUrl }),
    );
});

describe("getFileDownloadUrlAction", () => {
    describe("success", () => {
        it("returns a presigned URL for a public file without authorizing the caller", async () => {
            // Arrange
            findFileEntryByIdMock.mockResolvedValue(buildFileEntry(true));

            // Act
            const result = await getFileDownloadUrlAction({
                concedentOrganizationId,
                fileEntryId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({ url: downloadUrl });
            expect(createPresignedDownloadUrlMock).toHaveBeenCalledWith(
                documentId,
            );
            expect(canManageFolderByIdMock).not.toHaveBeenCalled();
        });

        it("authorizes the caller against the parent folder before issuing a URL for a private file", async () => {
            // Arrange
            findFileEntryByIdMock.mockResolvedValue(buildFileEntry(false));

            // Act
            const result = await getFileDownloadUrlAction({
                concedentOrganizationId,
                fileEntryId,
            });

            // Assert
            expectSuccessResult(result);
            expect(canManageFolderByIdMock).toHaveBeenCalledWith(
                concedentOrganizationId,
                parentFolderId,
            );
            expect(createPresignedDownloadUrlMock).toHaveBeenCalledWith(
                documentId,
            );
        });
    });

    describe("failure", () => {
        it("returns the validation failure without loading the file when the input is invalid", async () => {
            // Arrange
            const invalidFileEntryId = "not-a-uuid";

            // Act
            const result = await getFileDownloadUrlAction({
                concedentOrganizationId,
                fileEntryId: invalidFileEntryId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(findFileEntryByIdMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure when the file entry does not exist", async () => {
            // Arrange
            findFileEntryByIdMock.mockResolvedValue(null);

            // Act
            const result = await getFileDownloadUrlAction({
                concedentOrganizationId,
                fileEntryId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.contentLibrary.errors.fileNotFound,
            );
            expect(createPresignedDownloadUrlMock).not.toHaveBeenCalled();
        });

        it("does not issue a URL when the caller cannot manage the parent folder of a private file", async () => {
            // Arrange
            findFileEntryByIdMock.mockResolvedValue(buildFileEntry(false));
            canManageFolderByIdMock.mockRejectedValue(new Error("forbidden"));

            // Act
            const downloading = getFileDownloadUrlAction({
                concedentOrganizationId,
                fileEntryId,
            });

            // Assert
            await expect(downloading).rejects.toThrow("forbidden");
            expect(createPresignedDownloadUrlMock).not.toHaveBeenCalled();
        });
    });
});
