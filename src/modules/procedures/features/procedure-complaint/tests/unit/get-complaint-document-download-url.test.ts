import { beforeEach, describe, expect, it, vi } from "vitest";

import { failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { complaintDocumentField } from "../../domain/complaint-document";
import type { ProcedureComplaint } from "../../domain/procedure-complaint";

const { createPresignedDownloadUrlMock } = vi.hoisted(() => ({
    createPresignedDownloadUrlMock: vi.fn(),
}));

vi.mock("@/building-blocks/document", () => ({
    documentService: {
        createPresignedDownloadUrl: createPresignedDownloadUrlMock,
    },
}));

import { getComplaintDocumentDownloadUrlUseCase } from "../../application/get-complaint-document-download-url/get-complaint-document-download-url";

const complaintDocumentId = "019ee082-1de6-7000-a92b-01af505a2bc1";
const decisionDocumentId = "019ee082-1de6-7000-a92b-01af505a2bc3";
const additionalDocumentId = "019ee082-1de6-7000-a92b-01af505a2bc4";
const rulingDocumentId = "019ee082-1de6-7000-a92b-01af505a2bc5";
const downloadUrl = "https://storage.example.test/decision.pdf";

function buildComplaint(): ProcedureComplaint {
    return {
        complaintDocumentId,
        additionalDocuments: [{ documentId: additionalDocumentId }],
        decisions: [
            { documentId: decisionDocumentId },
            { documentId: rulingDocumentId },
        ],
    } as unknown as ProcedureComplaint;
}

beforeEach(() => {
    vi.clearAllMocks();
    createPresignedDownloadUrlMock.mockResolvedValue(
        success({ url: downloadUrl }),
    );
});

describe("getComplaintDocumentDownloadUrlUseCase", () => {
    describe("success", () => {
        it("resolves the complaint document to a presigned download url", async () => {
            // Arrange
            const complaint = buildComplaint();

            // Act
            const result = await getComplaintDocumentDownloadUrlUseCase(
                complaint,
                { documentField: complaintDocumentField.complaint },
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({ url: downloadUrl });
            expect(createPresignedDownloadUrlMock).toHaveBeenCalledWith(
                complaintDocumentId,
            );
        });

        it("resolves a decision document the complaint owns", async () => {
            // Arrange
            const complaint = buildComplaint();

            // Act
            const result = await getComplaintDocumentDownloadUrlUseCase(
                complaint,
                {
                    documentField: complaintDocumentField.decision,
                    documentId: decisionDocumentId,
                },
            );

            // Assert
            expectSuccessResult(result);
            expect(createPresignedDownloadUrlMock).toHaveBeenCalledWith(
                decisionDocumentId,
            );
        });

        it("resolves a ruling document the complaint owns through the decision field", async () => {
            // Arrange
            const complaint = buildComplaint();

            // Act
            const result = await getComplaintDocumentDownloadUrlUseCase(
                complaint,
                {
                    documentField: complaintDocumentField.decision,
                    documentId: rulingDocumentId,
                },
            );

            // Assert
            expectSuccessResult(result);
            expect(createPresignedDownloadUrlMock).toHaveBeenCalledWith(
                rulingDocumentId,
            );
        });

        it("resolves an accompanying document the complaint owns", async () => {
            // Arrange
            const complaint = buildComplaint();

            // Act
            const result = await getComplaintDocumentDownloadUrlUseCase(
                complaint,
                {
                    documentField: complaintDocumentField.additional,
                    documentId: additionalDocumentId,
                },
            );

            // Assert
            expectSuccessResult(result);
            expect(createPresignedDownloadUrlMock).toHaveBeenCalledWith(
                additionalDocumentId,
            );
        });
    });

    describe("failure", () => {
        it("reports not found for a decision download that names an accompanying document", async () => {
            // Arrange
            const complaint = buildComplaint();

            // Act
            const result = await getComplaintDocumentDownloadUrlUseCase(
                complaint,
                {
                    documentField: complaintDocumentField.decision,
                    documentId: additionalDocumentId,
                },
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(createPresignedDownloadUrlMock).not.toHaveBeenCalled();
        });

        it("reports not found for an accompanying document id the complaint does not own", async () => {
            // Arrange
            const complaint = buildComplaint();

            // Act
            const result = await getComplaintDocumentDownloadUrlUseCase(
                complaint,
                {
                    documentField: complaintDocumentField.additional,
                    documentId: decisionDocumentId,
                },
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(createPresignedDownloadUrlMock).not.toHaveBeenCalled();
        });
    });
});
