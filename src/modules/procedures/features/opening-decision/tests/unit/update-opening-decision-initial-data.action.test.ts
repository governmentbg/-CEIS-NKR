import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";

const {
    revalidatePathMock,
    findOpeningDecisionMock,
    canManageOpeningDecisionMock,
    updateInitialDataUseCaseMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    findOpeningDecisionMock: vi.fn(),
    canManageOpeningDecisionMock: vi.fn(),
    updateInitialDataUseCaseMock: vi.fn(),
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
    "../../application/update-opening-decision-initial-data/update-opening-decision-initial-data",
    () => ({
        updateOpeningDecisionInitialDataUseCase: updateInitialDataUseCaseMock,
    }),
);

const { updateOpeningDecisionInitialDataAction } = await import(
    "../../application/update-opening-decision-initial-data/update-opening-decision-initial-data.action"
);

const openingDecisionId = createUuid();
const validInput = {
    openingDecisionId,
    announcementType: null,
    additionalLegalBasis: null,
    hasEntryConditions: null,
    entryConditions: [],
    additionalOperativeClauses: [],
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe("updateOpeningDecisionInitialDataAction", () => {
    describe("failure", () => {
        it("rejects a malformed decision id before loading the decision", async () => {
            // Act
            const result = await updateOpeningDecisionInitialDataAction({
                ...validInput,
                openingDecisionId: "not-a-uuid",
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["openingDecisionId"]],
            });
            expect(findOpeningDecisionMock).not.toHaveBeenCalled();
            expect(updateInitialDataUseCaseMock).not.toHaveBeenCalled();
        });

        it("reports a decision that does not exist before authorizing the caller", async () => {
            // Arrange
            findOpeningDecisionMock.mockResolvedValue(null);

            // Act
            const result =
                await updateOpeningDecisionInitialDataAction(validInput);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(canManageOpeningDecisionMock).not.toHaveBeenCalled();
            expect(updateInitialDataUseCaseMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating the decision page", async () => {
            // Arrange
            const openingDecision = { id: openingDecisionId };
            const useCaseFailure = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notFound,
            });
            findOpeningDecisionMock.mockResolvedValue(openingDecision);
            updateInitialDataUseCaseMock.mockResolvedValue(useCaseFailure);

            // Act
            const result =
                await updateOpeningDecisionInitialDataAction(validInput);

            // Assert
            expect(result).toBe(useCaseFailure);
            expect(canManageOpeningDecisionMock).toHaveBeenCalledWith(
                openingDecision,
            );
            expect(updateInitialDataUseCaseMock).toHaveBeenCalledWith(
                openingDecision,
                expect.objectContaining({ openingDecisionId }),
            );
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
