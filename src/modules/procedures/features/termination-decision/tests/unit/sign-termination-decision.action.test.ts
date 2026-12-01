import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: { canManageTerminationDecision: vi.fn() },
}));
vi.mock("../../infrastructure/termination-decision-repository", () => ({
    terminationDecisionRepository: { findById: vi.fn() },
}));
vi.mock(
    "../../application/sign-termination-decision/sign-termination-decision",
    () => ({
        signTerminationDecisionUseCase: vi.fn(),
    }),
);

import { str } from "@/building-blocks/application/localization";
import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { signTerminationDecisionAction } from "../../application/sign-termination-decision/sign-termination-decision.action";
import { terminationDecisionRepository } from "../../infrastructure/termination-decision-repository";

const findDecisionMock = vi.mocked(terminationDecisionRepository.findById);

const terminationDecisionId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6d";
const validInput = {
    terminationDecisionId,
    signedDocumentId: "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6e",
    decisionNumber: "РД-12",
    decisionDate: new Date("2026-10-14T00:00:00.000Z"),
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe("signTerminationDecisionAction", () => {
    describe("failure", () => {
        it("rejects a termination decision id that is not a uuid without loading the decision", async () => {
            // Act
            const result = await signTerminationDecisionAction({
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
            const result = await signTerminationDecisionAction(validInput);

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
