import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
    notFound: vi.fn(() => {
        throw new Error("NEXT_NOT_FOUND");
    }),
}));
vi.mock("@/modules/procedures", () => ({
    getProcedureBatchClosingDocumentDownloadUrl: vi.fn(),
}));

import { notFound } from "next/navigation";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { getProcedureBatchClosingDocumentDownloadUrl } from "@/modules/procedures";
import { GET } from "../../route";

const getDownloadUrl = vi.mocked(getProcedureBatchClosingDocumentDownloadUrl);

const organizationId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6b";
const procedureId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6c";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("GET procedure batch closing document download", () => {
    describe("success", () => {
        it("redirects to the presigned closing document url", async () => {
            // Arrange
            const url = "https://storage.example.test/closing-document.pdf";
            getDownloadUrl.mockResolvedValue(success({ url }));

            // Act
            const response = await GET(new Request("http://localhost"), {
                params: Promise.resolve({ organizationId, procedureId }),
            });

            // Assert
            expect(getDownloadUrl).toHaveBeenCalledWith({
                organizationId,
                procedureId,
            });
            expect(response.status).toBe(302);
            expect(response.headers.get("Location")).toBe(url);
        });
    });

    describe("failure", () => {
        it("responds not found when the closing document cannot be resolved", async () => {
            // Arrange
            getDownloadUrl.mockResolvedValue(
                failure({
                    kind: failureKind.notFound,
                    messageKeyword: "documents.invalid",
                }),
            );

            // Act
            const responsePromise = GET(new Request("http://localhost"), {
                params: Promise.resolve({ organizationId, procedureId }),
            });

            // Assert
            await expect(responsePromise).rejects.toThrow("NEXT_NOT_FOUND");
            expect(notFound).toHaveBeenCalledTimes(1);
        });
    });
});
