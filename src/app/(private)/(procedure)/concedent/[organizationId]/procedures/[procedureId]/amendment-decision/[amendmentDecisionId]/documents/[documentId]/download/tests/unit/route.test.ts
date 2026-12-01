import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/modules/procedures", () => ({
    getAmendmentDecisionDocumentArchiveDownload: vi.fn(),
    toDecisionArchiveResponse: vi.fn(),
}));

import { success } from "@/building-blocks/domain/result";
import {
    getAmendmentDecisionDocumentArchiveDownload,
    toDecisionArchiveResponse,
} from "@/modules/procedures";
import { GET } from "../../route";

const getArchiveDownload = vi.mocked(
    getAmendmentDecisionDocumentArchiveDownload,
);
const toArchiveResponse = vi.mocked(toDecisionArchiveResponse);

beforeEach(() => {
    vi.clearAllMocks();
});

describe("GET amendment decision document download", () => {
    describe("success", () => {
        it("answers with the archive resolved for the document in the route", async () => {
            // Arrange
            const documentId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6b";
            const archiveResult = success({
                fileName: "amendment-decision.zip",
                entries: [],
            });
            const archiveResponse = new Response("archive");
            getArchiveDownload.mockResolvedValue(archiveResult);
            toArchiveResponse.mockResolvedValue(archiveResponse);

            // Act
            const response = await GET(new Request("http://localhost"), {
                params: Promise.resolve({ documentId }),
            });

            // Assert
            expect(getArchiveDownload).toHaveBeenCalledWith(documentId);
            expect(toArchiveResponse).toHaveBeenCalledWith(archiveResult);
            expect(response).toBe(archiveResponse);
        });
    });
});
