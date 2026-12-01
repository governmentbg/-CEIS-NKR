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
    getProcedureMock,
    canManageProcedureMock,
    createUseCaseMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    getProcedureMock: vi.fn(),
    canManageProcedureMock: vi.fn(),
    createUseCaseMock: vi.fn(),
}));

vi.mock("next/cache", () => ({
    revalidatePath: revalidatePathMock,
}));

vi.mock("../../../procedure", () => ({
    getProcedure: getProcedureMock,
}));

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageProcedure: canManageProcedureMock,
    },
}));

vi.mock(
    "../../application/create-concessionaire-selection-decision/create-concessionaire-selection-decision",
    () => ({
        createConcessionaireSelectionDecisionUseCase: createUseCaseMock,
    }),
);

import { createConcessionaireSelectionDecisionAction } from "../../application/create-concessionaire-selection-decision/create-concessionaire-selection-decision.action";
import { ConcessionaireSelectionDecisionKind } from "../../domain/concessionaire-selection-decision-kind";

const procedureId = createUuid();
const concedentOrganizationId = createUuid();
const procedure = { id: procedureId, concedentOrganizationId };
const decisionId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
    getProcedureMock.mockResolvedValue(procedure);
    createUseCaseMock.mockResolvedValue(
        success({ concessionaireSelectionDecisionId: decisionId }),
    );
});

describe("createConcessionaireSelectionDecisionAction", () => {
    describe("success", () => {
        it("creates the decision for an authorized procedure and revalidates its layout", async () => {
            // Act
            const result = await createConcessionaireSelectionDecisionAction({
                procedureId,
                kind: ConcessionaireSelectionDecisionKind.FirstRanked,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                concessionaireSelectionDecisionId: decisionId,
            });
            expect(canManageProcedureMock).toHaveBeenCalledWith(procedure);
            expect(createUseCaseMock).toHaveBeenCalledWith(
                procedure,
                ConcessionaireSelectionDecisionKind.FirstRanked,
            );
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/procedures/${procedureId}`,
                "layout",
            );
        });
    });

    describe("failure", () => {
        it("returns the validation failure without loading the procedure when the input is invalid", async () => {
            // Act
            const result = await createConcessionaireSelectionDecisionAction({
                procedureId: "not-a-uuid",
                kind: ConcessionaireSelectionDecisionKind.FirstRanked,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(getProcedureMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure without authorizing when the procedure does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result = await createConcessionaireSelectionDecisionAction({
                procedureId,
                kind: ConcessionaireSelectionDecisionKind.FirstRanked,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(canManageProcedureMock).not.toHaveBeenCalled();
        });

        it("returns the use-case failure without revalidating the layout", async () => {
            // Arrange
            const rejection = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notFound,
            });
            createUseCaseMock.mockResolvedValue(rejection);

            // Act
            const result = await createConcessionaireSelectionDecisionAction({
                procedureId,
                kind: ConcessionaireSelectionDecisionKind.FirstRanked,
            });

            // Assert
            expect(result).toBe(rejection);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
