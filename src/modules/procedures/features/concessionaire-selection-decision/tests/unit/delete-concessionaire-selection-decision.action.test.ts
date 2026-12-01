import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const {
    revalidatePathMock,
    findByIdMock,
    canManageDecisionMock,
    getProcedureMock,
    deleteUseCaseMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    findByIdMock: vi.fn(),
    canManageDecisionMock: vi.fn(),
    getProcedureMock: vi.fn(),
    deleteUseCaseMock: vi.fn(),
}));

vi.mock("next/cache", () => ({
    revalidatePath: revalidatePathMock,
}));

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageConcessionaireSelectionDecision: canManageDecisionMock,
    },
}));

vi.mock("../../../procedure", () => ({
    getProcedure: getProcedureMock,
}));

vi.mock(
    "../../infrastructure/concessionaire-selection-decision-repository",
    () => ({
        concessionaireSelectionDecisionRepository: {
            findById: findByIdMock,
        },
    }),
);

vi.mock(
    "../../application/delete-concessionaire-selection-decision/delete-concessionaire-selection-decision",
    () => ({
        deleteConcessionaireSelectionDecisionUseCase: deleteUseCaseMock,
    }),
);

import { deleteConcessionaireSelectionDecisionAction } from "../../application/delete-concessionaire-selection-decision/delete-concessionaire-selection-decision.action";

const decisionId = createUuid();
const procedureId = createUuid();
const concedentOrganizationId = createUuid();
const decision = { id: decisionId, procedureId };
const procedure = { id: procedureId, concedentOrganizationId };

beforeEach(() => {
    vi.clearAllMocks();
    findByIdMock.mockResolvedValue(decision);
    getProcedureMock.mockResolvedValue(procedure);
    deleteUseCaseMock.mockResolvedValue(success());
});

describe("deleteConcessionaireSelectionDecisionAction", () => {
    describe("success", () => {
        it("deletes an authorized decision and returns the procedure it belonged to", async () => {
            // Act
            const result = await deleteConcessionaireSelectionDecisionAction({
                concessionaireSelectionDecisionId: decisionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                procedureId,
                concedentOrganizationId,
            });
            expect(canManageDecisionMock).toHaveBeenCalledWith(decision);
            expect(deleteUseCaseMock).toHaveBeenCalledWith(decision);
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/procedures/${procedureId}`,
                "layout",
            );
        });
    });

    describe("failure", () => {
        it("returns the validation failure without loading the decision when the id is invalid", async () => {
            // Act
            const result = await deleteConcessionaireSelectionDecisionAction({
                concessionaireSelectionDecisionId: "not-a-uuid",
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(findByIdMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure without authorizing when the decision does not exist", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(null);

            // Act
            const result = await deleteConcessionaireSelectionDecisionAction({
                concessionaireSelectionDecisionId: decisionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(canManageDecisionMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure when the decision's procedure does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result = await deleteConcessionaireSelectionDecisionAction({
                concessionaireSelectionDecisionId: decisionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(deleteUseCaseMock).not.toHaveBeenCalled();
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });

        it("returns the use-case failure without revalidating the layout", async () => {
            // Arrange
            const rejection = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notFound,
            });
            deleteUseCaseMock.mockResolvedValue(rejection);

            // Act
            const result = await deleteConcessionaireSelectionDecisionAction({
                concessionaireSelectionDecisionId: decisionId,
            });

            // Assert
            expect(result).toBe(rejection);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
