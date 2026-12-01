import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { ComplainantType } from "../../domain/complainant-type";
import { ComplaintReviewBody } from "../../domain/complaint-review-body";
import { ComplaintSubject } from "../../domain/complaint-subject";

const { canManageComplaintMock, publishProcedureComplaintUseCaseMock } =
    vi.hoisted(() => ({
        canManageComplaintMock: vi.fn(),
        publishProcedureComplaintUseCaseMock: vi.fn(),
    }));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageComplaint: canManageComplaintMock,
    },
}));

vi.mock(
    "../../application/publish-procedure-complaint/publish-procedure-complaint",
    () => ({
        publishProcedureComplaintUseCase: publishProcedureComplaintUseCaseMock,
    }),
);

import { publishProcedureComplaintAction } from "../../application/publish-procedure-complaint/publish-procedure-complaint.action";

const procedureComplaintId = "019ee082-1de6-7000-a92b-01af505a2bc1";
const complaintDocumentId = "019ee082-1de6-7000-a92b-01af505a2bc3";

const publishInput = {
    procedureComplaintId,
    complainantType: ComplainantType.NaturalPerson,
    complainantName: "Иван Петров Георгиев",
    complainantRepresentative: null,
    isParticipant: true,
    complaintRegNumber: "ВХ-123/2026",
    complaintSubmitDate: new Date("2026-06-24T00:00:00.000Z"),
    complaintReceiptDate: new Date("2026-06-25T00:00:00.000Z"),
    reviewBody: ComplaintReviewBody.Cpc,
    complaintSubject: [ComplaintSubject.OpeningDecision],
    complaintDocumentId,
    additionalDocumentIds: [],
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe("publishProcedureComplaintAction", () => {
    describe("failure", () => {
        it("rejects a malformed complaint id before authorizing", async () => {
            // Arrange
            const malformedId = "not-a-uuid";

            // Act
            const result = await publishProcedureComplaintAction({
                ...publishInput,
                procedureComplaintId: malformedId,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedureComplaintId"]],
            });
            expect(canManageComplaintMock).not.toHaveBeenCalled();
            expect(publishProcedureComplaintUseCaseMock).not.toHaveBeenCalled();
        });

        it("returns the authorization failure without publishing the complaint", async () => {
            // Arrange
            const authorizationFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: str.procedures.errors.notFound,
            });
            canManageComplaintMock.mockResolvedValue(authorizationFailure);

            // Act
            const result = await publishProcedureComplaintAction(publishInput);

            // Assert
            expect(result).toBe(authorizationFailure);
            expect(publishProcedureComplaintUseCaseMock).not.toHaveBeenCalled();
        });
    });
});
