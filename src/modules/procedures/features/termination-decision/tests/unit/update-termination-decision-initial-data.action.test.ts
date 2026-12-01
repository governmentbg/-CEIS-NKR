import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: { canManageTerminationDecision: vi.fn() },
}));
vi.mock("../../infrastructure/termination-decision-repository", () => ({
    terminationDecisionRepository: { findById: vi.fn() },
}));
vi.mock(
    "../../application/update-termination-decision-initial-data/update-termination-decision-initial-data",
    () => ({
        updateTerminationDecisionInitialDataUseCase: vi.fn(),
    }),
);

import { str } from "@/building-blocks/application/localization";
import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { updateTerminationDecisionInitialDataAction } from "../../application/update-termination-decision-initial-data/update-termination-decision-initial-data.action";
import { terminationDecisionRepository } from "../../infrastructure/termination-decision-repository";

const findDecisionMock = vi.mocked(terminationDecisionRepository.findById);

const terminationDecisionId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6d";
const validInput = {
    terminationDecisionId,
    terminationDecisionType: null,
    terminationLegalBasis: null,
    additionalLegalBasis: null,
    factualCircumstances: null,
    motives: null,
    newProcedureConcessionName: null,
    newProcedureOpeningNoticeType: null,
    hasContractEntryConditions: null,
    repeatProcedureConditionType: null,
    openingNoticeChanges: [],
    documentationChanges: [],
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe("updateTerminationDecisionInitialDataAction", () => {
    describe("failure", () => {
        it("rejects a termination decision id that is not a uuid without loading the decision", async () => {
            // Act
            const result = await updateTerminationDecisionInitialDataAction({
                ...validInput,
                terminationDecisionId: "not-a-uuid",
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["terminationDecisionId"]],
            });
            expect(findDecisionMock).not.toHaveBeenCalled();
        });

        it("responds not found when the termination decision does not exist", async () => {
            // Arrange
            findDecisionMock.mockResolvedValue(null);

            // Act
            const result =
                await updateTerminationDecisionInitialDataAction(validInput);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.terminationDecisionNotFound,
            );
            expect(
                procedureAuthorizationService.canManageTerminationDecision,
            ).not.toHaveBeenCalled();
        });
    });
});
