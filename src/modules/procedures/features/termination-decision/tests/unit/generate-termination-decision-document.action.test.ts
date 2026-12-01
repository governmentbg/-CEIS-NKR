import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("../../../../procedure-authorization-service", () => ({
    procedureAuthorizationService: { canManageTerminationDecision: vi.fn() },
}));
vi.mock("../../infrastructure/termination-decision-repository", () => ({
    terminationDecisionRepository: { findById: vi.fn() },
}));
vi.mock(
    "../../application/generate-termination-decision-document/generate-termination-decision-document",
    () => ({ generateTerminationDecisionDocumentUseCase: vi.fn() }),
);

import { revalidatePath } from "next/cache";
import { str } from "@/building-blocks/application/localization";
import { failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { generateTerminationDecisionDocumentUseCase } from "../../application/generate-termination-decision-document/generate-termination-decision-document";
import { generateTerminationDecisionDocumentAction } from "../../application/generate-termination-decision-document/generate-termination-decision-document.action";
import { TerminationDecisionDocumentType } from "../../domain/termination-decision-document-type";
import { terminationDecisionRepository } from "../../infrastructure/termination-decision-repository";

const revalidatePathMock = vi.mocked(revalidatePath);
const findDecisionMock = vi.mocked(terminationDecisionRepository.findById);
const canManageDecisionMock = vi.mocked(
    procedureAuthorizationService.canManageTerminationDecision,
);
const generateUseCaseMock = vi.mocked(
    generateTerminationDecisionDocumentUseCase,
);

const terminationDecisionId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6d";
const terminationDecisionDocumentId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6e";
const documentId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6f";
const procedureId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6b";
const concedentOrganizationId = "0190a1b2-c3d4-7e5f-8a6b-1c2d3e4f5a6c";
const terminationDecision = { id: terminationDecisionId } as never;
const documentType = TerminationDecisionDocumentType.CouncilApproval;

beforeEach(() => {
    vi.clearAllMocks();
    findDecisionMock.mockResolvedValue(terminationDecision);
});

describe("generateTerminationDecisionDocumentAction", () => {
    describe("success", () => {
        it("generates the document of an authorized termination decision and revalidates its procedure page", async () => {
            // Arrange
            generateUseCaseMock.mockResolvedValue(
                success({
                    terminationDecisionDocumentId,
                    documentId,
                    concedentOrganizationId,
                    procedureId,
                }),
            );

            // Act
            const result = await generateTerminationDecisionDocumentAction({
                terminationDecisionId,
                type: documentType,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                terminationDecisionDocumentId,
                documentId,
            });
            expect(canManageDecisionMock).toHaveBeenCalledWith(
                terminationDecision,
            );
            expect(generateUseCaseMock).toHaveBeenCalledWith(
                terminationDecision,
                documentType,
            );
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `/concedent/${concedentOrganizationId}/procedures/${procedureId}/termination-decision`,
            );
        });
    });

    describe("failure", () => {
        it("rejects a termination decision id that is not a uuid without loading anything", async () => {
            // Act
            const result = await generateTerminationDecisionDocumentAction({
                terminationDecisionId: "not-a-uuid",
                type: documentType,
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
            const result = await generateTerminationDecisionDocumentAction({
                terminationDecisionId,
                type: documentType,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.terminationDecisionNotFound,
            );
            expect(generateUseCaseMock).not.toHaveBeenCalled();
        });
    });
});
