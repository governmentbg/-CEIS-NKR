import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
    notFound: vi.fn(() => {
        throw new Error("NEXT_NOT_FOUND");
    }),
}));
vi.mock("@/modules/procedures", () => ({
    getOpeningDecisionByProcedureId: vi.fn(),
    getSignedOpeningDecisionArchiveDownload: vi.fn(),
    toDecisionArchiveResponse: vi.fn(),
}));

import { notFound } from "next/navigation";
import { success } from "@/building-blocks/domain/result";
import {
    getOpeningDecisionByProcedureId,
    getSignedOpeningDecisionArchiveDownload,
    toDecisionArchiveResponse,
} from "@/modules/procedures";
import { GET } from "../../route";

const getOpeningDecision = vi.mocked(getOpeningDecisionByProcedureId);
const getArchiveDownload = vi.mocked(getSignedOpeningDecisionArchiveDownload);
const toArchiveResponse = vi.mocked(toDecisionArchiveResponse);

const procedureId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6b";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("GET signed opening decision download", () => {
    describe("success", () => {
        it("answers with the signed archive of the procedure's opening decision", async () => {
            // Arrange
            const openingDecisionId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6c";
            const archiveResult = success({
                fileName: "signed-opening-decision.zip",
                entries: [],
            });
            const archiveResponse = new Response("archive");
            getOpeningDecision.mockResolvedValue({
                id: openingDecisionId,
            } as Awaited<ReturnType<typeof getOpeningDecisionByProcedureId>>);
            getArchiveDownload.mockResolvedValue(archiveResult);
            toArchiveResponse.mockResolvedValue(archiveResponse);

            // Act
            const response = await GET(new Request("http://localhost"), {
                params: Promise.resolve({ procedureId }),
            });

            // Assert
            expect(getOpeningDecision).toHaveBeenCalledWith(procedureId);
            expect(getArchiveDownload).toHaveBeenCalledWith(openingDecisionId);
            expect(toArchiveResponse).toHaveBeenCalledWith(archiveResult);
            expect(response).toBe(archiveResponse);
        });
    });

    describe("failure", () => {
        it("responds not found when the procedure has no opening decision", async () => {
            // Arrange
            getOpeningDecision.mockResolvedValue(null);

            // Act
            const responsePromise = GET(new Request("http://localhost"), {
                params: Promise.resolve({ procedureId }),
            });

            // Assert
            await expect(responsePromise).rejects.toThrow("NEXT_NOT_FOUND");
            expect(notFound).toHaveBeenCalledTimes(1);
            expect(getArchiveDownload).not.toHaveBeenCalled();
        });
    });
});
