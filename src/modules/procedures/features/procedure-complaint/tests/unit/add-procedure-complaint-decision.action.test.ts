import { revalidatePath } from "next/cache";
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { str } from "@/building-blocks/application/localization";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import * as addDecisionModule from "../../application/add-procedure-complaint-decision/add-procedure-complaint-decision";
import { addProcedureComplaintDecisionAction } from "../../application/add-procedure-complaint-decision/add-procedure-complaint-decision.action";
import { ComplaintReviewBody } from "../../domain/complaint-review-body";
import { ProcedureComplaintDecisionType } from "../../domain/procedure-complaint-decision-type";

const procedureComplaintId = "019ee082-1de6-7000-a92b-01af505a2bc1";
const decisionId = "019ee082-1de6-7000-a92b-01af505a2bd1";
const procedure = {
    id: "019ee082-1de6-7000-a92b-01af505a2bb6",
    concedentOrganizationId: "019ee082-1de6-7000-a92b-01af505a2ba0",
};
const procedureComplaint = { id: procedureComplaintId };

const input = {
    procedureComplaintId,
    type: ProcedureComplaintDecisionType.Ruling,
    reviewBody: ComplaintReviewBody.Cpc,
    decisionNumber: "123",
    decisionDate: new Date("2026-06-24T00:00:00.000Z"),
    documentId: "019ee082-1de6-7000-a92b-01af505a2bc3",
};

let canManageComplaintMock: MockInstance<
    typeof procedureAuthorizationService.canManageComplaint
>;
let addDecisionMock: MockInstance<
    typeof addDecisionModule.addProcedureComplaintDecisionUseCase
>;

beforeEach(() => {
    canManageComplaintMock = vi
        .spyOn(procedureAuthorizationService, "canManageComplaint")
        .mockResolvedValue(success({ procedureComplaint, procedure }) as never);
    addDecisionMock = vi
        .spyOn(addDecisionModule, "addProcedureComplaintDecisionUseCase")
        .mockResolvedValue(success({ decisionId }));
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("addProcedureComplaintDecisionAction", () => {
    describe("success", () => {
        it("adds the decision and revalidates the complaints of the procedure", async () => {
            // Arrange & Act
            const result = await addProcedureComplaintDecisionAction(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({ decisionId });
            expect(canManageComplaintMock).toHaveBeenCalledWith(
                procedureComplaintId,
            );
            expect(addDecisionMock).toHaveBeenCalledWith(
                procedureComplaint,
                procedure,
                input,
            );
            expect(vi.mocked(revalidatePath)).toHaveBeenCalledWith(
                `/concedent/${procedure.concedentOrganizationId}/procedures/${procedure.id}/complaints`,
                "layout",
            );
        });
    });

    describe("failure", () => {
        it("rejects a malformed complaint id before authorizing", async () => {
            // Arrange
            const malformedInput = { ...input, procedureComplaintId: "x" };

            // Act
            const result =
                await addProcedureComplaintDecisionAction(malformedInput);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedureComplaintId"]],
            });
            expect(canManageComplaintMock).not.toHaveBeenCalled();
            expect(addDecisionMock).not.toHaveBeenCalled();
        });

        it("returns the authorization failure without adding the decision", async () => {
            // Arrange
            const authorizationFailure = failure({
                kind: failureKind.notFound,
                messageKeyword: str.procedures.errors.notFound,
            });
            canManageComplaintMock.mockResolvedValue(authorizationFailure);

            // Act
            const result = await addProcedureComplaintDecisionAction(input);

            // Assert
            expect(result).toBe(authorizationFailure);
            expect(addDecisionMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating", async () => {
            // Arrange
            const useCaseFailure = failure({
                kind: failureKind.state,
                messageKeyword:
                    str.procedures.errors.complaintDecisionRequiresPublished,
            });
            addDecisionMock.mockResolvedValue(useCaseFailure);

            // Act
            const result = await addProcedureComplaintDecisionAction(input);

            // Assert
            expect(result).toBe(useCaseFailure);
            expect(vi.mocked(revalidatePath)).not.toHaveBeenCalled();
        });
    });
});
