import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";

const {
    revalidatePathMock,
    findOpeningDecisionMock,
    canManageOpeningDecisionMock,
    signOpeningDecisionUseCaseMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    findOpeningDecisionMock: vi.fn(),
    canManageOpeningDecisionMock: vi.fn(),
    signOpeningDecisionUseCaseMock: vi.fn(),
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
    "../../application/sign-opening-decision/sign-opening-decision",
    () => ({
        signOpeningDecisionUseCase: signOpeningDecisionUseCaseMock,
    }),
);

const { signOpeningDecisionAction } = await import(
    "../../application/sign-opening-decision/sign-opening-decision.action"
);

const openingDecisionId = createUuid();
const validInput = {
    openingDecisionId,
    signedDocumentId: createUuid(),
    decisionNumber: "РД-12",
    decisionDate: new Date("2026-10-01T00:00:00.000Z"),
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe("signOpeningDecisionAction", () => {
    describe("failure", () => {
        it("rejects a malformed decision id before loading the decision", async () => {
            // Act
            const result = await signOpeningDecisionAction({
                ...validInput,
                openingDecisionId: "not-a-uuid",
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["openingDecisionId"]],
            });
            expect(findOpeningDecisionMock).not.toHaveBeenCalled();
            expect(signOpeningDecisionUseCaseMock).not.toHaveBeenCalled();
        });

        it("reports a decision that does not exist before authorizing the caller", async () => {
            // Arrange
            findOpeningDecisionMock.mockResolvedValue(null);

            // Act
            const result = await signOpeningDecisionAction(validInput);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(canManageOpeningDecisionMock).not.toHaveBeenCalled();
            expect(signOpeningDecisionUseCaseMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating the procedure", async () => {
            // Arrange
            const openingDecision = { id: openingDecisionId };
            const useCaseFailure = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notFound,
            });
            findOpeningDecisionMock.mockResolvedValue(openingDecision);
            signOpeningDecisionUseCaseMock.mockResolvedValue(useCaseFailure);

            // Act
            const result = await signOpeningDecisionAction(validInput);

            // Assert
            expect(result).toBe(useCaseFailure);
            expect(canManageOpeningDecisionMock).toHaveBeenCalledWith(
                openingDecision,
            );
            expect(signOpeningDecisionUseCaseMock).toHaveBeenCalledWith(
                openingDecision,
                validInput,
            );
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
