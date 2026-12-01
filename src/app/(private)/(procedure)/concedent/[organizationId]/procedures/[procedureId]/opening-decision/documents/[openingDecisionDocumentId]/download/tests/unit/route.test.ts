import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/modules/procedures", () => ({
    getOpeningDecisionDocumentArchiveDownload: vi.fn(),
    toDecisionArchiveResponse: vi.fn(),
}));

import { success } from "@/building-blocks/domain/result";
import {
    getOpeningDecisionDocumentArchiveDownload,
    toDecisionArchiveResponse,
} from "@/modules/procedures";
import { GET } from "../../route";

const getArchiveDownload = vi.mocked(getOpeningDecisionDocumentArchiveDownload);
const toArchiveResponse = vi.mocked(toDecisionArchiveResponse);

beforeEach(() => {
    vi.clearAllMocks();
});

describe("GET opening decision document download", () => {
    describe("success", () => {
        it("answers with the archive resolved for the opening decision document in the route", async () => {
            // Arrange
            const openingDecisionDocumentId =
                "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6b";
            const archiveResult = success({
                fileName: "opening-decision.zip",
                entries: [],
            });
            const archiveResponse = new Response("archive");
            getArchiveDownload.mockResolvedValue(archiveResult);
            toArchiveResponse.mockResolvedValue(archiveResponse);

            // Act
            const response = await GET(new Request("http://localhost"), {
                params: Promise.resolve({ openingDecisionDocumentId }),
            });

            // Assert
            expect(getArchiveDownload).toHaveBeenCalledWith(
                openingDecisionDocumentId,
            );
            expect(toArchiveResponse).toHaveBeenCalledWith(archiveResult);
            expect(response).toBe(archiveResponse);
        });
    });
});
