import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { complaintDocumentField } from "../../domain/complaint-document";

const { canManageComplaintMock, getComplaintDocumentDownloadUrlUseCaseMock } =
    vi.hoisted(() => ({
        canManageComplaintMock: vi.fn(),
        getComplaintDocumentDownloadUrlUseCaseMock: vi.fn(),
    }));

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageComplaint: canManageComplaintMock,
    },
}));

vi.mock(
    "../../application/get-complaint-document-download-url/get-complaint-document-download-url",
    () => ({
        getComplaintDocumentDownloadUrlUseCase:
            getComplaintDocumentDownloadUrlUseCaseMock,
    }),
);

import { getComplaintDocumentDownloadUrlAction } from "../../application/get-complaint-document-download-url/get-complaint-document-download-url.action";

const procedureComplaintId = "019ee082-1de6-7000-a92b-01af505a2bc1";

beforeEach(() => {
    vi.clearAllMocks();
});

describe("getComplaintDocumentDownloadUrlAction", () => {
    describe("failure", () => {
        it("rejects a malformed complaint id before authorizing", async () => {
            // Arrange
            const malformedId = "not-a-uuid";

            // Act
            const result = await getComplaintDocumentDownloadUrlAction({
                procedureComplaintId: malformedId,
                documentField: complaintDocumentField.complaint,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(canManageComplaintMock).not.toHaveBeenCalled();
            expect(
                getComplaintDocumentDownloadUrlUseCaseMock,
            ).not.toHaveBeenCalled();
        });

        it("returns the authorization failure without resolving the document", async () => {
            // Arrange
            const authorizationFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: str.procedures.errors.notFound,
            });
            canManageComplaintMock.mockResolvedValue(authorizationFailure);

            // Act
            const result = await getComplaintDocumentDownloadUrlAction({
                procedureComplaintId,
                documentField: complaintDocumentField.complaint,
            });

            // Assert
            expect(result).toBe(authorizationFailure);
            expect(
                getComplaintDocumentDownloadUrlUseCaseMock,
            ).not.toHaveBeenCalled();
        });
    });
});
