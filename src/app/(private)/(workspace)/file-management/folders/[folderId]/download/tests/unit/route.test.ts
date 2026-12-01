import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/building-blocks/document", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/building-blocks/document")>()),
    createZipDownloadStream: vi.fn(),
}));
vi.mock("@/modules/content-library", () => {
    class FolderDownloadLimitExceededError extends Error {}

    return {
        collectFolderFiles: vi.fn(),
        FolderDownloadLimitExceededError,
        folderAuthorizationService: { canManageFolderById: vi.fn() },
    };
});

import {
    buildContentDispositionHeader,
    createZipDownloadStream,
} from "@/building-blocks/document";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    collectFolderFiles,
    FolderDownloadLimitExceededError,
    folderAuthorizationService,
} from "@/modules/content-library";
import { GET } from "../../route";

const canManageFolderById = vi.mocked(
    folderAuthorizationService.canManageFolderById,
);
const collectFiles = vi.mocked(collectFolderFiles);
const createZipStream = vi.mocked(createZipDownloadStream);

const folderId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6b";
const concedentOrganizationId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6c";
const folderName = "Отчети";
const requestUrl = `http://localhost/file-management/folders/${folderId}/download?concedentOrganizationId=${concedentOrganizationId}`;
const entries = [{ relativePath: "report.pdf", blobPath: "blobs/report.pdf" }];

function callGet() {
    return GET(new Request(requestUrl), {
        params: Promise.resolve({ folderId }),
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    canManageFolderById.mockResolvedValue({ name: folderName } as never);
    collectFiles.mockResolvedValue(entries as never);
});

describe("GET folder download", () => {
    describe("success", () => {
        it("answers with the folder as a zip archive named after the folder", async () => {
            // Arrange
            const zipStream = new ReadableStream<Uint8Array>();
            createZipStream.mockResolvedValue(success(zipStream));

            // Act
            const response = await callGet();

            // Assert
            expect(canManageFolderById).toHaveBeenCalledWith(
                concedentOrganizationId,
                folderId,
            );
            expect(collectFiles).toHaveBeenCalledWith(folderId);
            expect(createZipStream).toHaveBeenCalledWith(entries);
            expect(response.status).toBe(200);
            expect(response.headers.get("Content-Type")).toBe(
                "application/zip",
            );
            expect(response.headers.get("Content-Disposition")).toBe(
                buildContentDispositionHeader(`${folderName}.zip`),
            );
        });

        it("responds payload too large when the folder exceeds the download limit", async () => {
            // Arrange
            collectFiles.mockRejectedValue(
                new FolderDownloadLimitExceededError(
                    "Folder exceeds the download limit.",
                ),
            );

            // Act
            const response = await callGet();

            // Assert
            expect(response.status).toBe(413);
            expect(createZipStream).not.toHaveBeenCalled();
        });

        it("responds not found when the zip archive cannot be created", async () => {
            // Arrange
            createZipStream.mockResolvedValue(
                failure({
                    kind: failureKind.validation,
                    messageKeyword: "documents.invalid",
                }),
            );

            // Act
            const response = await callGet();

            // Assert
            expect(response.status).toBe(404);
        });
    });

    describe("failure", () => {
        it("rethrows an unexpected error while collecting the folder files", async () => {
            // Arrange
            const collectionError = new Error("blob storage unavailable");
            collectFiles.mockRejectedValue(collectionError);

            // Act
            const responsePromise = callGet();

            // Assert
            await expect(responsePromise).rejects.toBe(collectionError);
            expect(createZipStream).not.toHaveBeenCalled();
        });
    });
});
