import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/building-blocks/document", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/building-blocks/document")>()),
    createZipDownloadStream: vi.fn(),
}));
vi.mock("@/modules/content-library", () => {
    class FolderDownloadLimitExceededError extends Error {}

    return {
        collectPublicFolderFiles: vi.fn(),
        FolderDownloadLimitExceededError,
        getFolder: vi.fn(),
        getPublicContentItemFolderLink: vi.fn(),
        publicContentAuthorizationService: {
            requirePublicContentManageAll: vi.fn(),
        },
    };
});

import {
    buildContentDispositionHeader,
    createZipDownloadStream,
} from "@/building-blocks/document";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    collectPublicFolderFiles,
    FolderDownloadLimitExceededError,
    getFolder,
    getPublicContentItemFolderLink,
    publicContentAuthorizationService,
} from "@/modules/content-library";
import { GET } from "../../route";

const collectFiles = vi.mocked(collectPublicFolderFiles);
const createZipStream = vi.mocked(createZipDownloadStream);
const getFolderById = vi.mocked(getFolder);
const getItemFolderLink = vi.mocked(getPublicContentItemFolderLink);
const requireManageAll = vi.mocked(
    publicContentAuthorizationService.requirePublicContentManageAll,
);

const publicContentItemId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6b";
const folderId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6c";
const folderName = "Документи";
const entries = [
    { relativePath: "decision.pdf", blobPath: "blobs/decision.pdf" },
];

function callGet(query = `folderId=${folderId}`) {
    return GET(
        new Request(
            `http://localhost/public-content/internal-links/${publicContentItemId}/download?${query}`,
        ),
        { params: Promise.resolve({ publicContentItemId }) },
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    getItemFolderLink.mockResolvedValue({ isPublic: true } as never);
    getFolderById.mockResolvedValue({
        isPublic: true,
        name: folderName,
    } as never);
    collectFiles.mockResolvedValue(entries as never);
    createZipStream.mockResolvedValue(
        success(new ReadableStream<Uint8Array>()),
    );
});

describe("GET public content internal link download", () => {
    describe("success", () => {
        it("answers with the public folder as a zip archive named after the folder", async () => {
            // Arrange
            const zipStream = new ReadableStream<Uint8Array>();
            createZipStream.mockResolvedValue(success(zipStream));

            // Act
            const response = await callGet();

            // Assert
            expect(getItemFolderLink).toHaveBeenCalledWith(publicContentItemId);
            expect(getFolderById).toHaveBeenCalledWith(folderId);
            expect(requireManageAll).not.toHaveBeenCalled();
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

        it("requires the manage-all permission before serving a folder linked from a private item", async () => {
            // Arrange
            getItemFolderLink.mockResolvedValue({ isPublic: false } as never);

            // Act
            const response = await callGet();

            // Assert
            expect(requireManageAll).toHaveBeenCalledTimes(1);
            expect(response.status).toBe(200);
        });

        it("responds not found for a malformed public content item id without looking anything up", async () => {
            // Arrange
            const malformedId = "not-a-uuid";

            // Act
            const response = await GET(
                new Request(
                    `http://localhost/public-content/internal-links/${malformedId}/download?folderId=${folderId}`,
                ),
                {
                    params: Promise.resolve({
                        publicContentItemId: malformedId,
                    }),
                },
            );

            // Assert
            expect(response.status).toBe(404);
            expect(getItemFolderLink).not.toHaveBeenCalled();
        });

        it("responds not found when the folder id query parameter is missing", async () => {
            // Arrange
            const query = "";

            // Act
            const response = await callGet(query);

            // Assert
            expect(response.status).toBe(404);
            expect(getItemFolderLink).not.toHaveBeenCalled();
        });

        it("responds not found when the public content item does not exist", async () => {
            // Arrange
            getItemFolderLink.mockResolvedValue(undefined as never);

            // Act
            const response = await callGet();

            // Assert
            expect(response.status).toBe(404);
            expect(getFolderById).not.toHaveBeenCalled();
            expect(collectFiles).not.toHaveBeenCalled();
        });

        it("responds not found when the folder is missing or not public", async () => {
            // Arrange
            getFolderById.mockResolvedValue({ isPublic: false } as never);

            // Act
            const response = await callGet();

            // Assert
            expect(response.status).toBe(404);
            expect(collectFiles).not.toHaveBeenCalled();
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
        });
    });
});
