import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { OpeningDecisionDocumentType } from "../../domain/opening-decision-document-type";

const {
    revalidatePathMock,
    findOpeningDecisionMock,
    canManageOpeningDecisionMock,
    generateDocumentUseCaseMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    findOpeningDecisionMock: vi.fn(),
    canManageOpeningDecisionMock: vi.fn(),
    generateDocumentUseCaseMock: vi.fn(),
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
    "../../application/generate-opening-decision-document/generate-opening-decision-document",
    () => ({
        generateOpeningDecisionDocumentUseCase: generateDocumentUseCaseMock,
    }),
);

const { generateOpeningDecisionDocumentAction } = await import(
    "../../application/generate-opening-decision-document/generate-opening-decision-document.action"
);

const openingDecisionId = createUuid();
const validInput = {
    openingDecisionId,
    type: OpeningDecisionDocumentType.PreliminaryControl,
};

beforeEach(() => {
    vi.clearAllMocks();
});

describe("generateOpeningDecisionDocumentAction", () => {
    describe("failure", () => {
        it("rejects a malformed decision id before loading the decision", async () => {
            // Act
            const result = await generateOpeningDecisionDocumentAction({
                ...validInput,
                openingDecisionId: "not-a-uuid",
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["openingDecisionId"]],
            });
            expect(findOpeningDecisionMock).not.toHaveBeenCalled();
            expect(generateDocumentUseCaseMock).not.toHaveBeenCalled();
        });

        it("reports a decision that does not exist before authorizing the caller", async () => {
            // Arrange
            findOpeningDecisionMock.mockResolvedValue(null);

            // Act
            const result =
                await generateOpeningDecisionDocumentAction(validInput);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(canManageOpeningDecisionMock).not.toHaveBeenCalled();
            expect(generateDocumentUseCaseMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating the decision page", async () => {
            // Arrange
            const openingDecision = { id: openingDecisionId };
            const useCaseFailure = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notFound,
            });
            findOpeningDecisionMock.mockResolvedValue(openingDecision);
            generateDocumentUseCaseMock.mockResolvedValue(useCaseFailure);

            // Act
            const result =
                await generateOpeningDecisionDocumentAction(validInput);

            // Assert
            expect(result).toBe(useCaseFailure);
            expect(canManageOpeningDecisionMock).toHaveBeenCalledWith(
                openingDecision,
            );
            expect(generateDocumentUseCaseMock).toHaveBeenCalledWith(
                openingDecision,
                validInput.type,
            );
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
