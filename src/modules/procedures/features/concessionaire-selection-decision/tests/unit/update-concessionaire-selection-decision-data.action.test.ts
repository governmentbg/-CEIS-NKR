import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";

const { findByIdMock, canManageDecisionMock } = vi.hoisted(() => ({
    findByIdMock: vi.fn(),
    canManageDecisionMock: vi.fn(),
}));

vi.mock("next/cache", () => ({
    revalidatePath: vi.fn(),
}));

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageConcessionaireSelectionDecision: canManageDecisionMock,
    },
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
    "../../application/update-concessionaire-selection-decision-data/update-concessionaire-selection-decision-data",
    () => ({
        updateConcessionaireSelectionDecisionDataUseCase: vi.fn(),
    }),
);

import { updateConcessionaireSelectionDecisionDataAction } from "../../application/update-concessionaire-selection-decision-data/update-concessionaire-selection-decision-data.action";

const decisionId = createUuid();

beforeEach(() => {
    vi.clearAllMocks();
    findByIdMock.mockResolvedValue({ id: decisionId, isSecondRanked: false });
});

describe("updateConcessionaireSelectionDecisionDataAction", () => {
    describe("failure", () => {
        it("returns the validation failure without loading the decision when the target id is invalid", async () => {
            // Act
            const result =
                await updateConcessionaireSelectionDecisionDataAction({
                    concessionaireSelectionDecisionId: "not-a-uuid",
                } as never);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(findByIdMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure without authorizing when the decision does not exist", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(null);

            // Act
            const result =
                await updateConcessionaireSelectionDecisionDataAction({
                    concessionaireSelectionDecisionId: decisionId,
                } as never);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(canManageDecisionMock).not.toHaveBeenCalled();
        });
    });
});
