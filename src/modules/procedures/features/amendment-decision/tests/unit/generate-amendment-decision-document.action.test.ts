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
    canManageAmendmentDecisionMock,
    generateUseCaseMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    findByIdMock: vi.fn(),
    canManageAmendmentDecisionMock: vi.fn(),
    generateUseCaseMock: vi.fn(),
}));

vi.mock("next/cache", () => ({
    revalidatePath: revalidatePathMock,
}));

vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: {
        canManageAmendmentDecision: canManageAmendmentDecisionMock,
    },
}));

vi.mock("../../infrastructure/amendment-decision-repository", () => ({
    amendmentDecisionRepository: {
        findById: findByIdMock,
    },
}));

vi.mock(
    "../../application/generate-amendment-decision-document/generate-amendment-decision-document",
    () => ({
        generateAmendmentDecisionDocumentUseCase: generateUseCaseMock,
    }),
);

import { generateAmendmentDecisionDocumentAction } from "../../application/generate-amendment-decision-document/generate-amendment-decision-document.action";

const amendmentDecisionId = createUuid();
const procedureId = createUuid();
const concedentOrganizationId = createUuid();
const decision = { id: amendmentDecisionId };

beforeEach(() => {
    vi.clearAllMocks();
    findByIdMock.mockResolvedValue(decision);
});

describe("generateAmendmentDecisionDocumentAction", () => {
    describe("success", () => {
        it("generates the document for an authorized decision and revalidates its page", async () => {
            // Arrange
            const documentIds = {
                amendmentDecisionDocumentId: createUuid(),
                documentId: createUuid(),
            };
            generateUseCaseMock.mockResolvedValue(
                success({
                    ...documentIds,
                    concedentOrganizationId,
                    procedureId,
                }),
            );

            // Act
            const result = await generateAmendmentDecisionDocumentAction({
                amendmentDecisionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual(documentIds);
            expect(canManageAmendmentDecisionMock).toHaveBeenCalledWith(
                decision,
            );
            expect(generateUseCaseMock).toHaveBeenCalledWith(decision);
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/procedures/${procedureId}/amendment-decision/${amendmentDecisionId}`,
            );
        });
    });

    describe("failure", () => {
        it("returns the validation failure without loading the decision when the id is invalid", async () => {
            // Arrange
            const invalidAmendmentDecisionId = "not-a-uuid";

            // Act
            const result = await generateAmendmentDecisionDocumentAction({
                amendmentDecisionId: invalidAmendmentDecisionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(findByIdMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure without authorizing when the decision does not exist", async () => {
            // Arrange
            findByIdMock.mockResolvedValue(null);

            // Act
            const result = await generateAmendmentDecisionDocumentAction({
                amendmentDecisionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(canManageAmendmentDecisionMock).not.toHaveBeenCalled();
        });

        it("returns the use-case failure without revalidating the page", async () => {
            // Arrange
            const rejection = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notFound,
            });
            generateUseCaseMock.mockResolvedValue(rejection);

            // Act
            const result = await generateAmendmentDecisionDocumentAction({
                amendmentDecisionId,
            });

            // Assert
            expect(result).toBe(rejection);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
