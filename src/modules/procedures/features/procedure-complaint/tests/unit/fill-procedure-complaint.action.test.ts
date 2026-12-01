import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind } from "@/building-blocks/domain/result";

const { canManageComplaintMock, fillProcedureComplaintUseCaseMock } =
    vi.hoisted(() => ({
        canManageComplaintMock: vi.fn(),
        fillProcedureComplaintUseCaseMock: vi.fn(),
    }));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageComplaint: canManageComplaintMock,
    },
}));

vi.mock(
    "../../application/fill-procedure-complaint/fill-procedure-complaint",
    () => ({
        fillProcedureComplaintUseCase: fillProcedureComplaintUseCaseMock,
    }),
);

import { fillProcedureComplaintAction } from "../../application/fill-procedure-complaint/fill-procedure-complaint.action";
import { ComplainantType } from "../../domain/complainant-type";
import { ComplaintReviewBody } from "../../domain/complaint-review-body";
import { ComplaintSubject } from "../../domain/complaint-subject";

const procedureComplaintId = "019ee082-1de6-7000-a92b-01af505a2bc1";
const complaintDocumentId = "019ee082-1de6-7000-a92b-01af505a2bc3";

const fillInput = {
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

describe("fillProcedureComplaintAction", () => {
    describe("failure", () => {
        it("returns the authorization failure without filling the complaint", async () => {
            // Arrange
            const authorizationFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: str.procedures.errors.notFound,
            });
            canManageComplaintMock.mockResolvedValue(authorizationFailure);

            // Act
            const result = await fillProcedureComplaintAction(fillInput);

            // Assert
            expect(result).toBe(authorizationFailure);
            expect(canManageComplaintMock).toHaveBeenCalledWith(
                procedureComplaintId,
            );
            expect(fillProcedureComplaintUseCaseMock).not.toHaveBeenCalled();
        });
    });
});
