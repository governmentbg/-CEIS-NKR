import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import type { OpeningDecision } from "../../domain/opening-decision";

const {
    getProcedureMock,
    updateMock,
    updateApprovalActDataMock,
    ensureInDraftStatusMock,
} = vi.hoisted(() => ({
    getProcedureMock: vi.fn(),
    updateMock: vi.fn(),
    updateApprovalActDataMock: vi.fn(),
    ensureInDraftStatusMock: vi.fn(),
}));

vi.mock("@/building-blocks/infrastructure/database", () => ({
    executeInTransaction: <T>(work: () => Promise<T>) => work(),
}));
vi.mock("../../../procedure", () => ({ getProcedure: getProcedureMock }));
vi.mock("../../infrastructure/opening-decision-repository", () => ({
    openingDecisionRepository: { update: updateMock },
}));

const { updateOpeningDecisionApprovalActDataUseCase } = await import(
    "../../application/update-opening-decision-approval-act-data/update-opening-decision-approval-act-data"
);

const procedureId = createUuid();
const concedentOrganizationId = createUuid();
const input = {
    openingDecisionId: createUuid(),
    approvalActAuthority: "Общински съвет",
    approvalActNumber: "12",
    approvalActDate: new Date("2026-10-01T00:00:00.000Z"),
    signatoryName: "Иван Иванов",
};

function buildOpeningDecision(): OpeningDecision {
    return {
        id: input.openingDecisionId,
        procedureId,
        updateApprovalActData: updateApprovalActDataMock,
    } as unknown as OpeningDecision;
}

beforeEach(() => {
    vi.clearAllMocks();
    getProcedureMock.mockResolvedValue({
        id: procedureId,
        concedentOrganizationId,
        ensureInDraftStatus: ensureInDraftStatusMock,
    });
    ensureInDraftStatusMock.mockReturnValue(success());
    updateApprovalActDataMock.mockReturnValue(success());
});

describe("updateOpeningDecisionApprovalActDataUseCase", () => {
    describe("failure", () => {
        it("reports a procedure that no longer exists", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result = await updateOpeningDecisionApprovalActDataUseCase(
                buildOpeningDecision(),
                input,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(updateMock).not.toHaveBeenCalled();
        });

        it("returns the draft status failure for a procedure that is no longer a draft", async () => {
            // Arrange
            const draftFailure = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notInDraftStatus,
            });
            ensureInDraftStatusMock.mockReturnValue(draftFailure);

            // Act
            const result = await updateOpeningDecisionApprovalActDataUseCase(
                buildOpeningDecision(),
                input,
            );

            // Assert
            expect(result).toBe(draftFailure);
            expect(updateApprovalActDataMock).not.toHaveBeenCalled();
            expect(updateMock).not.toHaveBeenCalled();
        });

        it("returns the domain failure without persisting the decision", async () => {
            // Arrange
            const updateFailure = failure({
                kind: failureKind.validation,
                messageKeyword: str.core.validation.invalid,
            });
            updateApprovalActDataMock.mockReturnValue(updateFailure);

            // Act
            const result = await updateOpeningDecisionApprovalActDataUseCase(
                buildOpeningDecision(),
                input,
            );

            // Assert
            expect(result).toBe(updateFailure);
            expect(updateMock).not.toHaveBeenCalled();
        });
    });

    describe("success", () => {
        it("applies the approval act data, persists the decision and returns the procedure's location", async () => {
            // Arrange
            const openingDecision = buildOpeningDecision();

            // Act
            const result = await updateOpeningDecisionApprovalActDataUseCase(
                openingDecision,
                input,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                concedentOrganizationId,
                procedureId,
            });
            expect(updateApprovalActDataMock).toHaveBeenCalledWith({
                approvalActAuthority: input.approvalActAuthority,
                approvalActNumber: input.approvalActNumber,
                approvalActDate: input.approvalActDate,
                signatoryName: input.signatoryName,
            });
            expect(updateMock).toHaveBeenCalledWith(openingDecision);
        });
    });
});
