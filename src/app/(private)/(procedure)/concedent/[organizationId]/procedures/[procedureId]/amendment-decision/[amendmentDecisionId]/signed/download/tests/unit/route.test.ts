import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/modules/procedures", () => ({
    getSignedAmendmentDecisionArchiveDownload: vi.fn(),
    toDecisionArchiveResponse: vi.fn(),
}));

import { success } from "@/building-blocks/domain/result";
import {
    getSignedAmendmentDecisionArchiveDownload,
    toDecisionArchiveResponse,
} from "@/modules/procedures";
import { GET } from "../../route";

const getArchiveDownload = vi.mocked(getSignedAmendmentDecisionArchiveDownload);
const toArchiveResponse = vi.mocked(toDecisionArchiveResponse);

beforeEach(() => {
    vi.clearAllMocks();
});

describe("GET signed amendment decision download", () => {
    describe("success", () => {
        it("answers with the signed archive resolved for the amendment decision in the route", async () => {
            // Arrange
            const amendmentDecisionId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6b";
            const archiveResult = success({
                fileName: "signed-amendment-decision.zip",
                entries: [],
            });
            const archiveResponse = new Response("archive");
            getArchiveDownload.mockResolvedValue(archiveResult);
            toArchiveResponse.mockResolvedValue(archiveResponse);

            // Act
            const response = await GET(new Request("http://localhost"), {
                params: Promise.resolve({ amendmentDecisionId }),
            });

            // Assert
            expect(getArchiveDownload).toHaveBeenCalledWith(
                amendmentDecisionId,
            );
            expect(toArchiveResponse).toHaveBeenCalledWith(archiveResult);
            expect(response).toBe(archiveResponse);
        });
    });
});
