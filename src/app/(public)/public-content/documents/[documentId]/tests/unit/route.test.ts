import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
    notFound: vi.fn(() => {
        throw new Error("NEXT_NOT_FOUND");
    }),
}));
vi.mock("@/building-blocks/document", () => ({
    documentService: {
        getScopeId: vi.fn(),
        createPresignedDownloadUrl: vi.fn(),
    },
}));
vi.mock("@/modules/content-library", () => ({
    getPublicContentItemVisibilityByPageId: vi.fn(),
    publicContentAuthorizationService: {
        requirePublicContentManageAll: vi.fn(),
    },
}));

import { notFound } from "next/navigation";
import { documentService } from "@/building-blocks/document";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    getPublicContentItemVisibilityByPageId,
    publicContentAuthorizationService,
} from "@/modules/content-library";
import { GET } from "../../route";

const getScopeId = vi.mocked(documentService.getScopeId);
const createPresignedDownloadUrl = vi.mocked(
    documentService.createPresignedDownloadUrl,
);
const getPageVisibility = vi.mocked(getPublicContentItemVisibilityByPageId);
const requireManageAll = vi.mocked(
    publicContentAuthorizationService.requirePublicContentManageAll,
);

const documentId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6b";
const pageId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6c";
const downloadUrl = "https://storage.example.test/page-document.pdf";

function callGet() {
    return GET(new Request("http://localhost"), {
        params: Promise.resolve({ documentId }),
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    getScopeId.mockResolvedValue(success(pageId));
    createPresignedDownloadUrl.mockResolvedValue(success({ url: downloadUrl }));
});

describe("GET public content document", () => {
    describe("success", () => {
        it("redirects to the document of a public page without checking permissions", async () => {
            // Arrange
            getPageVisibility.mockResolvedValue({ isPublic: true } as never);

            // Act
            const response = await callGet();

            // Assert
            expect(getScopeId).toHaveBeenCalledWith(documentId);
            expect(getPageVisibility).toHaveBeenCalledWith(pageId);
            expect(requireManageAll).not.toHaveBeenCalled();
            expect(createPresignedDownloadUrl).toHaveBeenCalledWith(documentId);
            expect(response.status).toBe(302);
            expect(response.headers.get("Location")).toBe(downloadUrl);
        });

        it("redirects to the document of a private page after requiring the manage-all permission", async () => {
            // Arrange
            getPageVisibility.mockResolvedValue({ isPublic: false } as never);

            // Act
            const response = await callGet();

            // Assert
            expect(requireManageAll).toHaveBeenCalledTimes(1);
            expect(response.status).toBe(302);
            expect(response.headers.get("Location")).toBe(downloadUrl);
        });
    });

    describe("failure", () => {
        it("responds not found when the document has no scope", async () => {
            // Arrange
            getScopeId.mockResolvedValue(
                failure({
                    kind: failureKind.notFound,
                    messageKeyword: "documents.invalid",
                }),
            );

            // Act
            const responsePromise = callGet();

            // Assert
            await expect(responsePromise).rejects.toThrow("NEXT_NOT_FOUND");
            expect(notFound).toHaveBeenCalledTimes(1);
            expect(getPageVisibility).not.toHaveBeenCalled();
        });

        it("responds not found when the document is not attached to any page", async () => {
            // Arrange
            getScopeId.mockResolvedValue(success(null));

            // Act
            const responsePromise = callGet();

            // Assert
            await expect(responsePromise).rejects.toThrow("NEXT_NOT_FOUND");
            expect(getPageVisibility).not.toHaveBeenCalled();
        });

        it("requires the manage-all permission when the page does not exist", async () => {
            // Arrange
            getPageVisibility.mockResolvedValue(undefined as never);
            const forbiddenError = new Error("forbidden");
            requireManageAll.mockRejectedValueOnce(forbiddenError);

            // Act
            const responsePromise = callGet();

            // Assert
            await expect(responsePromise).rejects.toBe(forbiddenError);
            expect(createPresignedDownloadUrl).not.toHaveBeenCalled();
        });

        it("responds not found when the presigned download url cannot be created", async () => {
            // Arrange
            getPageVisibility.mockResolvedValue({ isPublic: true } as never);
            createPresignedDownloadUrl.mockResolvedValue(
                failure({
                    kind: failureKind.notFound,
                    messageKeyword: "documents.invalid",
                }),
            );

            // Act
            const responsePromise = callGet();

            // Assert
            await expect(responsePromise).rejects.toThrow("NEXT_NOT_FOUND");
        });
    });
});
