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
    findDecisionByIdMock,
    canManageAmendmentDecisionMock,
    signUseCaseMock,
} = vi.hoisted(() => ({
    revalidatePathMock: vi.fn(),
    findDecisionByIdMock: vi.fn(),
    canManageAmendmentDecisionMock: vi.fn(),
    signUseCaseMock: vi.fn(),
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
        findById: findDecisionByIdMock,
    },
}));

vi.mock(
    "../../application/sign-amendment-decision/sign-amendment-decision",
    () => ({
        signAmendmentDecisionUseCase: signUseCaseMock,
    }),
);

import { signAmendmentDecisionAction } from "../../application/sign-amendment-decision/sign-amendment-decision.action";

const amendmentDecisionId = createUuid();
const concedentOrganizationId = createUuid();
const procedureId = createUuid();
const decision = { id: amendmentDecisionId };

function buildInput() {
    return {
        amendmentDecisionId,
        signedDocumentId: createUuid(),
        decisionNumber: "12",
        decisionDate: new Date("2026-10-01T00:00:00.000Z"),
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    findDecisionByIdMock.mockResolvedValue(decision);
    signUseCaseMock.mockResolvedValue(
        success({ concedentOrganizationId, procedureId }),
    );
});

describe("signAmendmentDecisionAction", () => {
    describe("success", () => {
        it("signs the authorized decision and revalidates the procedure and decision pages", async () => {
            // Arrange
            const input = buildInput();

            // Act
            const result = await signAmendmentDecisionAction(input);

            // Assert
            expectSuccessResult(result);
            expect(canManageAmendmentDecisionMock).toHaveBeenCalledWith(
                decision,
            );
            expect(signUseCaseMock).toHaveBeenCalledWith(
                decision,
                expect.objectContaining({
                    signedDocumentId: input.signedDocumentId,
                }),
            );
            const procedurePath = `/concedent/${concedentOrganizationId}/procedures/${procedureId}`;
            expect(revalidatePathMock).toHaveBeenCalledWith(procedurePath);
            expect(revalidatePathMock).toHaveBeenCalledWith(
                `${procedurePath}/amendment-decision/${amendmentDecisionId}`,
            );
        });
    });

    describe("failure", () => {
        it("returns the validation failure without loading the decision when the input is invalid", async () => {
            // Arrange
            const invalidAmendmentDecisionId = "not-a-uuid";

            // Act
            const result = await signAmendmentDecisionAction({
                ...buildInput(),
                amendmentDecisionId: invalidAmendmentDecisionId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(findDecisionByIdMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure without authorizing when the decision does not exist", async () => {
            // Arrange
            findDecisionByIdMock.mockResolvedValue(null);

            // Act
            const result = await signAmendmentDecisionAction(buildInput());

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(canManageAmendmentDecisionMock).not.toHaveBeenCalled();
        });

        it("returns the use-case failure without revalidating the pages", async () => {
            // Arrange
            const rejection = failure({
                kind: failureKind.state,
                messageKeyword:
                    str.procedures.errors.amendmentDecisionCannotBeSigned,
            });
            signUseCaseMock.mockResolvedValue(rejection);

            // Act
            const result = await signAmendmentDecisionAction(buildInput());

            // Assert
            expect(result).toBe(rejection);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
