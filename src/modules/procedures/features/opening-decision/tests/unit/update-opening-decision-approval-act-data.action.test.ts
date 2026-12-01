import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";

const {
    revalidatePathMock,
    findOpeningDecisionMock,
    canManageOpeningDecisionMock,
    updateApprovalActDataUseCaseMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    findOpeningDecisionMock: vi.fn(),
    canManageOpeningDecisionMock: vi.fn(),
    updateApprovalActDataUseCaseMock: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));
vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageOpeningDecision: canManageOpeningDecisionMock,
    },
}));
vi.mock("../../infrastructure/opening-decision-repository", () => ({
    openingDecisionRepository: { findById: findOpeningDecisionMock },
}));
vi.mock(
    "../../application/update-opening-decision-approval-act-data/update-opening-decision-approval-act-data",
    () => ({
        updateOpeningDecisionApprovalActDataUseCase:
            updateApprovalActDataUseCaseMock,
    }),
);

const { updateOpeningDecisionApprovalActDataAction } = await import(
    "../../application/update-opening-decision-approval-act-data/update-opening-decision-approval-act-data.action"
);

const openingDecisionId = createUuid();
const validInput = {
    openingDecisionId,
    approvalActAuthority: "Общински съвет",
    approvalActNumber: "12",
    approvalActDate: new Date("2026-10-01T00:00:00.000Z"),
    signatoryName: "Иван Иванов",
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe("updateOpeningDecisionApprovalActDataAction", () => {
    describe("failure", () => {
        it("rejects a missing approval act authority without loading the decision", async () => {
            // Act
            const result = await updateOpeningDecisionApprovalActDataAction({
                ...validInput,
                approvalActAuthority: "",
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["approvalActAuthority"]],
            });
            expect(findOpeningDecisionMock).not.toHaveBeenCalled();
            expect(updateApprovalActDataUseCaseMock).not.toHaveBeenCalled();
        });

        it("reports a decision that does not exist before authorizing the caller", async () => {
            // Arrange
            findOpeningDecisionMock.mockResolvedValue(null);

            // Act
            const result =
                await updateOpeningDecisionApprovalActDataAction(validInput);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(canManageOpeningDecisionMock).not.toHaveBeenCalled();
            expect(updateApprovalActDataUseCaseMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating the decision page", async () => {
            // Arrange
            const openingDecision = { id: openingDecisionId };
            const useCaseFailure = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notFound,
            });
            findOpeningDecisionMock.mockResolvedValue(openingDecision);
            updateApprovalActDataUseCaseMock.mockResolvedValue(useCaseFailure);

            // Act
            const result =
                await updateOpeningDecisionApprovalActDataAction(validInput);

            // Assert
            expect(result).toBe(useCaseFailure);
            expect(canManageOpeningDecisionMock).toHaveBeenCalledWith(
                openingDecision,
            );
            expect(updateApprovalActDataUseCaseMock).toHaveBeenCalledWith(
                openingDecision,
                expect.objectContaining({
                    approvalActNumber: validInput.approvalActNumber,
                }),
            );
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
