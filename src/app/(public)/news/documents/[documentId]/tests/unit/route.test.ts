import { beforeEach, describe, expect, it, vi } from "vitest";

const { authorizationPermissions } = vi.hoisted(() => ({
    authorizationPermissions: {
        news: { manageAll: "news.manageAll" },
    },
}));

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
vi.mock("@/building-blocks/infrastructure/authorization", () => ({
    authorizationPermissions,
    authorizationService: { requirePermissions: vi.fn() },
}));
vi.mock("@/modules/news", () => ({
    getNewsArticleVisibilityById: vi.fn(),
}));

import { notFound } from "next/navigation";
import { documentService } from "@/building-blocks/document";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import { getNewsArticleVisibilityById } from "@/modules/news";
import { GET } from "../../route";

const getScopeId = vi.mocked(documentService.getScopeId);
const createPresignedDownloadUrl = vi.mocked(
    documentService.createPresignedDownloadUrl,
);
const requirePermissions = vi.mocked(authorizationService.requirePermissions);
const getArticleVisibility = vi.mocked(getNewsArticleVisibilityById);

const documentId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6b";
const newsArticleId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6c";
const downloadUrl = "https://storage.example.test/news-document.pdf";

function callGet() {
    return GET(new Request("http://localhost"), {
        params: Promise.resolve({ documentId }),
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    getScopeId.mockResolvedValue(success(newsArticleId));
    createPresignedDownloadUrl.mockResolvedValue(success({ url: downloadUrl }));
});

describe("GET news document", () => {
    describe("success", () => {
        it("redirects to the document of a public news article without checking permissions", async () => {
            // Arrange
            getArticleVisibility.mockResolvedValue({ isPublic: true } as never);

            // Act
            const response = await callGet();

            // Assert
            expect(getScopeId).toHaveBeenCalledWith(documentId);
            expect(getArticleVisibility).toHaveBeenCalledWith(newsArticleId);
            expect(requirePermissions).not.toHaveBeenCalled();
            expect(createPresignedDownloadUrl).toHaveBeenCalledWith(documentId);
            expect(response.status).toBe(302);
            expect(response.headers.get("Location")).toBe(downloadUrl);
        });

        it("redirects to the document of a private news article after requiring the manage-all permission", async () => {
            // Arrange
            getArticleVisibility.mockResolvedValue({
                isPublic: false,
            } as never);

            // Act
            const response = await callGet();

            // Assert
            expect(requirePermissions).toHaveBeenCalledWith({
                permissions: {
                    news: [authorizationPermissions.news.manageAll],
                },
            });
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
            expect(getArticleVisibility).not.toHaveBeenCalled();
        });

        it("responds not found when the document is not attached to any news article", async () => {
            // Arrange
            getScopeId.mockResolvedValue(success(null));

            // Act
            const responsePromise = callGet();

            // Assert
            await expect(responsePromise).rejects.toThrow("NEXT_NOT_FOUND");
            expect(getArticleVisibility).not.toHaveBeenCalled();
        });

        it("responds not found when the news article does not exist", async () => {
            // Arrange
            getArticleVisibility.mockResolvedValue(undefined as never);

            // Act
            const responsePromise = callGet();

            // Assert
            await expect(responsePromise).rejects.toThrow("NEXT_NOT_FOUND");
            expect(requirePermissions).not.toHaveBeenCalled();
            expect(createPresignedDownloadUrl).not.toHaveBeenCalled();
        });

        it("propagates the forbidden error when a private news article is requested without the permission", async () => {
            // Arrange
            getArticleVisibility.mockResolvedValue({
                isPublic: false,
            } as never);
            const forbiddenError = new Error("forbidden");
            requirePermissions.mockRejectedValueOnce(forbiddenError);

            // Act
            const responsePromise = callGet();

            // Assert
            await expect(responsePromise).rejects.toBe(forbiddenError);
            expect(createPresignedDownloadUrl).not.toHaveBeenCalled();
        });

        it("responds not found when the presigned download url cannot be created", async () => {
            // Arrange
            getArticleVisibility.mockResolvedValue({ isPublic: true } as never);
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
