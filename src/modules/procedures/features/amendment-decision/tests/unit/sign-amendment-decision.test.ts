import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind, success } from "@/building-blocks/domain/result";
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

vi.mock("../../infrastructure/amendment-decision-repository", () => ({
    amendmentDecisionRepository: {
        updateIfUnchanged: updateIfUnchangedMock,
    },
}));

import { signAmendmentDecisionUseCase } from "../../application/sign-amendment-decision/sign-amendment-decision";
import { AmendmentDecision } from "../../domain/amendment-decision";
import { AmendmentDecisionStatus } from "../../domain/amendment-decision-status";

const concedentOrganizationId = createUuid();
const procedureId = createUuid();
const signedDocumentId = createUuid();

function buildDecision(): AmendmentDecision {
    return new AmendmentDecision({
        id: createUuid(),
        procedureId,
        status: AmendmentDecisionStatus.ReadyForSign,
        legalBasisCorrection: [],
        additionalLegalBasis: null,
        factualCircumstances: null,
        hasDocumentationChanges: null,
        documentationChanges: [],
        additionalDispositiveItems: [],
        signatoryName: null,
        signedAmendmentDecisionDocumentId: null,
        decisionNumber: null,
        decisionDate: null,
    });
}

function buildInput() {
    return {
        amendmentDecisionId: createUuid(),
        signedDocumentId,
        decisionNumber: "12",
        decisionDate: new Date("2026-10-01T00:00:00.000Z"),
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    getProcedureMock.mockResolvedValue({
        id: procedureId,
        concedentOrganizationId,
    });
    validateForAttachMock.mockResolvedValue(
        success({
            id: signedDocumentId,
            contentType: "application/pdf",
            size: 1,
        }),
    );
    updateIfUnchangedMock.mockResolvedValue(true);
});

describe("signAmendmentDecisionUseCase", () => {
    describe("success", () => {
        it("signs the decision with the uploaded document and returns the procedure it belongs to", async () => {
            // Arrange
            const decision = buildDecision();
            const input = buildInput();

            // Act
            const result = await signAmendmentDecisionUseCase(decision, input);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                concedentOrganizationId,
                procedureId,
            });
            expect(decision.status).toBe(AmendmentDecisionStatus.Signed);
            expect(decision.signedAmendmentDecisionDocumentId).toBe(
                signedDocumentId,
            );
            expect(decision.decisionNumber).toBe(input.decisionNumber);
            expect(decision.decisionDate).toEqual(input.decisionDate);
            expect(updateIfUnchangedMock).toHaveBeenCalledWith(decision);
            expect(writeLogMock).toHaveBeenCalledWith({
                procedureId,
                decisionId: decision.id,
            });
        });
    });

    describe("failure", () => {
        it("returns a not-found failure without attaching the document when the procedure does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);
            const decision = buildDecision();

            // Act
            const result = await signAmendmentDecisionUseCase(
                decision,
                buildInput(),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(decision.status).toBe(AmendmentDecisionStatus.ReadyForSign);
            expect(updateIfUnchangedMock).not.toHaveBeenCalled();
        });

        it("returns a state failure when the decision changed while it was being signed", async () => {
            // Arrange
            updateIfUnchangedMock.mockResolvedValue(false);
            const decision = buildDecision();

            // Act
            const result = await signAmendmentDecisionUseCase(
                decision,
                buildInput(),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.amendmentDecisionCannotBeSigned,
            );
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });
});
