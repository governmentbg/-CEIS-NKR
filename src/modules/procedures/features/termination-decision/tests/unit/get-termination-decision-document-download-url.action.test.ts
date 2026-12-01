import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: { canManageTerminationDecision: vi.fn() },
}));
vi.mock(
    "../../application/get-termination-decision-document-download-url/get-termination-decision-document-download-url",
    () => ({ getTerminationDecisionDocumentDownloadUrl: vi.fn() }),
);

import { failureKind, success } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import {
    type GetTerminationDecisionDocumentDownloadUrlResult,
    getTerminationDecisionDocumentDownloadUrl,
} from "../../application/get-termination-decision-document-download-url/get-termination-decision-document-download-url";
import { getTerminationDecisionDocumentDownloadUrlAction } from "../../application/get-termination-decision-document-download-url/get-termination-decision-document-download-url.action";
import type { TerminationDecision } from "../../domain/termination-decision";

const documentDownloadUrlMock = vi.mocked(
    getTerminationDecisionDocumentDownloadUrl,
);

const terminationDecisionDocumentId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6e";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("getTerminationDecisionDocumentDownloadUrlAction", () => {
    describe("success", () => {
        it("answers with the document download url resolved for the requested document", async () => {
            // Arrange
            const documentUrl: GetTerminationDecisionDocumentDownloadUrlResult =
                {
                    url: "https://storage.example.test/decision.pdf",
                };
            const terminationDecision = {} as TerminationDecision;
            const useCaseResult = success(documentUrl);
            documentDownloadUrlMock.mockResolvedValue(useCaseResult);

            // Act
            const result =
                await getTerminationDecisionDocumentDownloadUrlAction({
                    terminationDecisionDocumentId,
                });
            const [{ authorizeManagement }] =
                documentDownloadUrlMock.mock.calls[0];
            await authorizeManagement(terminationDecision);

            // Assert
            expect(result).toBe(useCaseResult);
            expect(documentDownloadUrlMock).toHaveBeenCalledWith(
                expect.objectContaining({ terminationDecisionDocumentId }),
            );
            expect(
                procedureAuthorizationService.canManageTerminationDecision,
            ).toHaveBeenCalledWith(terminationDecision);
        });
    });

    describe("failure", () => {
        it("rejects a document id that is not a uuid without resolving the document", async () => {
            // Act
            const result =
                await getTerminationDecisionDocumentDownloadUrlAction({
                    terminationDecisionDocumentId: "not-a-uuid",
                });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["terminationDecisionDocumentId"]],
            });
            expect(documentDownloadUrlMock).not.toHaveBeenCalled();
        });
    });
});
