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
    generateUseCaseMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    findByIdMock: vi.fn(),
    canManageDecisionMock: vi.fn(),
    generateUseCaseMock: vi.fn(),
}));

vi.mock("next/cache", () => ({
    revalidatePath: revalidatePathMock,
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
    "../../application/generate-concessionaire-selection-decision-document/generate-concessionaire-selection-decision-document",
    () => ({
        generateConcessionaireSelectionDecisionDocumentUseCase:
            generateUseCaseMock,
    }),
);

import { generateConcessionaireSelectionDecisionDocumentAction } from "../../application/generate-concessionaire-selection-decision-document/generate-concessionaire-selection-decision-document.action";

const decisionId = createUuid();
const procedureId = createUuid();
const concedentOrganizationId = createUuid();
const decision = { id: decisionId };

beforeEach(() => {
    vi.clearAllMocks();
    findByIdMock.mockResolvedValue(decision);
});

describe("generateConcessionaireSelectionDecisionDocumentAction", () => {
    describe("success", () => {
        it("generates the document for an authorized decision and revalidates its page", async () => {
            // Arrange
            const generated = {
                concessionaireSelectionDecisionDocumentId: createUuid(),
                documentId: createUuid(),
                concedentOrganizationId,
                procedureId,
            };
            generateUseCaseMock.mockResolvedValue(success(generated));

            // Act
            const result =
                await generateConcessionaireSelectionDecisionDocumentAction({
                    concessionaireSelectionDecisionId: decisionId,
                });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                concessionaireSelectionDecisionDocumentId:
                    generated.concessionaireSelectionDecisionDocumentId,
                documentId: generated.documentId,
            });
            expect(canManageDecisionMock).toHaveBeenCalledWith(decision);
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/procedures/${procedureId}/concessionaire-selection-decision/${decisionId}`,
            );
        });
    });

    describe("failure", () => {
        it("returns the validation failure without loading the decision when the id is invalid", async () => {
            // Act
            const result =
                await generateConcessionaireSelectionDecisionDocumentAction({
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
            const result =
                await generateConcessionaireSelectionDecisionDocumentAction({
                    concessionaireSelectionDecisionId: decisionId,
                });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(canManageDecisionMock).not.toHaveBeenCalled();
        });

        it("returns the use-case failure without revalidating the page", async () => {
            // Arrange
            const rejection = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notFound,
            });
            generateUseCaseMock.mockResolvedValue(rejection);

            // Act
            const result =
                await generateConcessionaireSelectionDecisionDocumentAction({
                    concessionaireSelectionDecisionId: decisionId,
                });

            // Assert
            expect(result).toBe(rejection);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
