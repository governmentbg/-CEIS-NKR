import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
    "../../infrastructure/termination-decision-document-read-only-repository",
    () => ({
        terminationDecisionDocumentReadOnlyRepository: {
            findReferenceById: vi.fn(),
        },
    }),
);
vi.mock("../../infrastructure/termination-decision-repository", () => ({
    terminationDecisionRepository: { findById: vi.fn() },
}));

import { str } from "@/building-blocks/application/localization";
import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { getTerminationDecisionDocumentDownloadUrl } from "../../application/get-termination-decision-document-download-url/get-termination-decision-document-download-url";
import { terminationDecisionDocumentReadOnlyRepository } from "../../infrastructure/termination-decision-document-read-only-repository";
import { terminationDecisionRepository } from "../../infrastructure/termination-decision-repository";

const findReferenceMock = vi.mocked(
    terminationDecisionDocumentReadOnlyRepository.findReferenceById,
);
const findDecisionMock = vi.mocked(terminationDecisionRepository.findById);

const terminationDecisionDocumentId = "019ee082-4000-7000-a92b-04af505a2bb6";
const terminationDecisionId = "019ee082-2000-7000-a92b-02af505a2bb6";
const authorizeManagement = vi.fn();

beforeEach(() => {
    vi.clearAllMocks();
});

describe("getTerminationDecisionDocumentDownloadUrl", () => {
    describe("failure", () => {
        it("responds not found when the document reference does not exist", async () => {
            // Arrange
            findReferenceMock.mockResolvedValue(null as never);

            // Act
            const result = await getTerminationDecisionDocumentDownloadUrl({
                terminationDecisionDocumentId,
                authorizeManagement,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(findDecisionMock).not.toHaveBeenCalled();
        });

        it("responds not found when the termination decision of the document does not exist", async () => {
            // Arrange
            findReferenceMock.mockResolvedValue({
                terminationDecisionId,
            } as never);
            findDecisionMock.mockResolvedValue(null);

            // Act
            const result = await getTerminationDecisionDocumentDownloadUrl({
                terminationDecisionDocumentId,
                authorizeManagement,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.terminationDecisionNotFound,
            );
            expect(authorizeManagement).not.toHaveBeenCalled();
        });
    });
});
