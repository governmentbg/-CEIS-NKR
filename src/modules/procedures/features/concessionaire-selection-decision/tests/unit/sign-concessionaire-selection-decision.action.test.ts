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
    signUseCaseMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    findByIdMock: vi.fn(),
    canManageDecisionMock: vi.fn(),
    signUseCaseMock: vi.fn(),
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
    "../../application/sign-concessionaire-selection-decision/sign-concessionaire-selection-decision",
    () => ({
        signConcessionaireSelectionDecisionUseCase: signUseCaseMock,
    }),
);

import { signConcessionaireSelectionDecisionAction } from "../../application/sign-concessionaire-selection-decision/sign-concessionaire-selection-decision.action";

const decisionId = createUuid();
const procedureId = createUuid();
const concedentOrganizationId = createUuid();
const decision = { id: decisionId };

function buildInput() {
    return {
        concessionaireSelectionDecisionId: decisionId,
        signedDocumentId: createUuid(),
        decisionNumber: "7",
        decisionDate: new Date("2026-10-02T00:00:00.000Z"),
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    findByIdMock.mockResolvedValue(decision);
    signUseCaseMock.mockResolvedValue(
        success({ concedentOrganizationId, procedureId }),
    );
});

describe("signConcessionaireSelectionDecisionAction", () => {
    describe("success", () => {
        it("signs the authorized decision and revalidates the procedure and decision pages", async () => {
            // Act
            const result = await signConcessionaireSelectionDecisionAction(
                buildInput(),
            );

            // Assert
            expectSuccessResult(result);
            expect(canManageDecisionMock).toHaveBeenCalledWith(decision);
            expect(signUseCaseMock).toHaveBeenCalledWith(
                decision,
                expect.objectContaining({ decisionNumber: "7" }),
            );
            const procedurePath = `/concedent/${concedentOrganizationId}/procedures/${procedureId}`;
            expect(revalidatePathMock).toHaveBeenCalledWith(procedurePath);
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `${procedurePath}/concessionaire-selection-decision/${decisionId}`,
            );
        });
    });

    describe("failure", () => {
        it("returns the validation failure without loading the decision when the input is invalid", async () => {
            // Act
            const result = await signConcessionaireSelectionDecisionAction({
                ...buildInput(),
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
            const result = await signConcessionaireSelectionDecisionAction(
                buildInput(),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(canManageDecisionMock).not.toHaveBeenCalled();
        });

        it("returns the use-case failure without revalidating the pages", async () => {
            // Arrange
            const rejection = failure({
                kind: failureKind.validation,
                messageKeyword:
                    str.procedures.errors.signedDecisionFileInvalidType,
            });
            signUseCaseMock.mockResolvedValue(rejection);

            // Act
            const result = await signConcessionaireSelectionDecisionAction(
                buildInput(),
            );

            // Assert
            expect(result).toBe(rejection);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
