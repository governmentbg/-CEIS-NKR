import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const {
    getProcedureMock,
    validateForAttachMock,
    updateIfUnchangedMock,
    writeLogMock,
} = vi.hoisted(() => ({
    getProcedureMock: vi.fn(),
    validateForAttachMock: vi.fn(),
    updateIfUnchangedMock: vi.fn(),
    writeLogMock: vi.fn(),
}));

vi.mock("@/building-blocks/application-log", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("@/building-blocks/application-log")
    >()),
    prepareCurrentUserOperationLog: vi.fn(async () => writeLogMock),
}));

vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        executeInTransaction: vi.fn(<T>(work: () => Promise<T>) => work()),
    }),
);

vi.mock("@/building-blocks/document", () => ({
    documentService: {
        validateForAttach: validateForAttachMock,
    },
}));

vi.mock("../../../procedure", () => ({
    getProcedure: getProcedureMock,
}));

vi.mock(
    "../../infrastructure/concessionaire-selection-decision-repository",
    () => ({
        concessionaireSelectionDecisionRepository: {
            updateIfUnchanged: updateIfUnchangedMock,
        },
    }),
);

import { signConcessionaireSelectionDecisionUseCase } from "../../application/sign-concessionaire-selection-decision/sign-concessionaire-selection-decision";
import { ConcessionaireSelectionDecisionKind } from "../../domain/concessionaire-selection-decision-kind";

const procedureId = createUuid();
const concedentOrganizationId = createUuid();
const signedDocumentId = createUuid();

function buildProcedure(evaluationResult = success()) {
    return {
        id: procedureId,
        concedentOrganizationId,
        ensureOpen: vi.fn(() => evaluationResult),
    };
}

function buildDecision(signResult = success()) {
    return {
        id: createUuid(),
        procedureId,
        kind: ConcessionaireSelectionDecisionKind.FirstRanked,
        sign: vi.fn(() => signResult),
    };
}

function buildInput() {
    return {
        concessionaireSelectionDecisionId: createUuid(),
        signedDocumentId,
        decisionNumber: "7",
        decisionDate: new Date("2026-10-02T00:00:00.000Z"),
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    getProcedureMock.mockResolvedValue(buildProcedure());
    validateForAttachMock.mockResolvedValue(
        success({
            id: signedDocumentId,
            contentType: "application/pdf",
            size: 1,
        }),
    );
    updateIfUnchangedMock.mockResolvedValue(true);
});

describe("signConcessionaireSelectionDecisionUseCase", () => {
    describe("success", () => {
        it("signs the decision with the uploaded document and returns the procedure it belongs to", async () => {
            // Arrange
            const decision = buildDecision();

            // Act
            const result = await signConcessionaireSelectionDecisionUseCase(
                decision as never,
                buildInput() as never,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                concedentOrganizationId,
                procedureId,
            });
            expect(decision.sign).toHaveBeenCalledTimes(1);
            expect(updateIfUnchangedMock).toHaveBeenCalledWith(decision);
            expect(writeLogMock).toHaveBeenCalledWith({
                procedureId,
                decisionId: decision.id,
            });
        });
    });

    describe("failure", () => {
        it("returns a not-found failure without signing when the procedure does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);
            const decision = buildDecision();

            // Act
            const result = await signConcessionaireSelectionDecisionUseCase(
                decision as never,
                buildInput() as never,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(decision.sign).not.toHaveBeenCalled();
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });

        it("returns the attach failure without signing when the signed document cannot be attached", async () => {
            // Arrange
            const rejection = failure({
                kind: failureKind.validation,
                messageKeyword: str.procedures.errors.notFound,
            });
            validateForAttachMock.mockResolvedValue(rejection);
            const decision = buildDecision();

            // Act
            const result = await signConcessionaireSelectionDecisionUseCase(
                decision as never,
                buildInput() as never,
            );

            // Assert
            expect(result).toBe(rejection);
            expect(decision.sign).not.toHaveBeenCalled();
        });

        it("returns the open-procedure failure when the procedure is no longer open", async () => {
            // Arrange
            const rejection = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notFound,
            });
            getProcedureMock.mockResolvedValue(buildProcedure(rejection));
            const decision = buildDecision();

            // Act
            const result = await signConcessionaireSelectionDecisionUseCase(
                decision as never,
                buildInput() as never,
            );

            // Assert
            expect(result).toBe(rejection);
            expect(decision.sign).not.toHaveBeenCalled();
        });

        it("returns a state failure when the decision changed while it was being signed", async () => {
            // Arrange
            updateIfUnchangedMock.mockResolvedValue(false);

            // Act
            const result = await signConcessionaireSelectionDecisionUseCase(
                buildDecision() as never,
                buildInput() as never,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
