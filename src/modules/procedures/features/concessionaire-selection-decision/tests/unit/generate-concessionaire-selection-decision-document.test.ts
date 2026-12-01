import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const {
    renderPdfToBufferMock,
    documentPdfMock,
    getProcedureMock,
    getConcedentMock,
    getOpeningDecisionMock,
    findPreviousAwardMock,
    createGeneratedDocumentMock,
    deleteDocumentMock,
    findActiveDocumentMock,
    updateDocumentMock,
    createDocumentMock,
    updateIfUnchangedMock,
    writeLogMock,
} = vi.hoisted(() => ({
    renderPdfToBufferMock: vi.fn(),
    documentPdfMock: vi.fn(),
    getProcedureMock: vi.fn(),
    getConcedentMock: vi.fn(),
    getOpeningDecisionMock: vi.fn(),
    findPreviousAwardMock: vi.fn(),
    createGeneratedDocumentMock: vi.fn(),
    deleteDocumentMock: vi.fn(),
    findActiveDocumentMock: vi.fn(),
    updateDocumentMock: vi.fn(),
    createDocumentMock: vi.fn(),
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

vi.mock("@/building-blocks/pdf", () => ({
    renderPdfToBuffer: renderPdfToBufferMock,
}));

vi.mock("@/building-blocks/document", () => ({
    documentService: {
        createGeneratedDocument: createGeneratedDocumentMock,
        deleteById: deleteDocumentMock,
    },
}));

vi.mock("@/modules/core/contract", () => ({
    getConcedentOrganizationNameAndType: getConcedentMock,
}));

vi.mock("../../../opening-decision", () => ({
    getProcedureOpeningAct: getOpeningDecisionMock,
}));

vi.mock("../../../procedure", () => ({
    getProcedure: getProcedureMock,
}));

vi.mock(
    "../../documents/concessionaire-selection-decision-document.pdf",
    () => ({
        ConcessionaireSelectionDecisionDocumentPdf: documentPdfMock,
    }),
);

vi.mock(
    "../../infrastructure/concessionaire-selection-decision-document-repository",
    () => ({
        concessionaireSelectionDecisionDocumentRepository: {
            findActive: findActiveDocumentMock,
            update: updateDocumentMock,
            create: createDocumentMock,
        },
    }),
);

vi.mock(
    "../../infrastructure/concessionaire-selection-decision-repository",
    () => ({
        concessionaireSelectionDecisionRepository: {
            findByProcedureIdAndKind: findPreviousAwardMock,
            updateIfUnchanged: updateIfUnchangedMock,
        },
    }),
);

import { generateConcessionaireSelectionDecisionDocumentUseCase } from "../../application/generate-concessionaire-selection-decision-document/generate-concessionaire-selection-decision-document";
import { ConcessionaireSelectionDecisionKind } from "../../domain/concessionaire-selection-decision-kind";

const procedureId = createUuid();
const concedentOrganizationId = createUuid();
const documentId = createUuid();
const previousDecisionDate = new Date("2026-09-01T00:00:00.000Z");
const openingDecisionDate = new Date("2026-07-01T00:00:00.000Z");

type FakeOptions = {
    readonly kind?: string;
    readonly awardedParticipant?: unknown;
    readonly commissionProtocolNumber?: string | null;
    readonly secondRankAwardReason?: unknown;
    readonly procedureIdOverride?: string;
};

function buildDecision(options: FakeOptions = {}) {
    const kind =
        options.kind ?? ConcessionaireSelectionDecisionKind.FirstRanked;
    return {
        id: createUuid(),
        procedureId: options.procedureIdOverride ?? procedureId,
        kind,
        isSecondRanked:
            kind === ConcessionaireSelectionDecisionKind.SecondRanked,
        awardedParticipant:
            options.awardedParticipant === undefined
                ? { name: "Winner Ltd" }
                : options.awardedParticipant,
        concessionValue: { amount: 1000 },
        contractSigningSubject: "CONCESSIONAIRE",
        contractSigningTermDays: 30,
        motives: "Motives",
        additionalLegalBasis: null,
        otherFactualCircumstances: null,
        technicalFunctionalRequirements: null,
        otherFinancialEconomicRequirements: null,
        legalRequirements: null,
        additionalDispositiveItems: [],
        signatoryName: "Signatory",
        decisionNumber: "7",
        decisionDate: new Date("2026-10-01T00:00:00.000Z"),
        commissionProtocolNumber:
            options.commissionProtocolNumber === undefined
                ? "C-1"
                : options.commissionProtocolNumber,
        commissionProtocolDate: new Date("2026-08-01T00:00:00.000Z"),
        commissionAppointmentAct: "Act 1",
        secondRankAwardReason:
            options.secondRankAwardReason === undefined
                ? "REASON"
                : options.secondRankAwardReason,
        improvementConditionRequired: false,
        improvementConditions: null,
        ensureCanGenerateDocument: vi.fn(() => success()),
        markReadyForSign: vi.fn(),
    };
}

function buildProcedure() {
    return {
        id: procedureId,
        concedentOrganizationId,
        isJointProcedure: false,
        concessionName: "Sunny Beach",
        ensureOpen: vi.fn(() => success()),
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    getProcedureMock.mockResolvedValue(buildProcedure());
    getConcedentMock.mockResolvedValue({
        concedentName: "Varna Municipality",
        concedentType: ConcedentType.Municipal,
    });
    getOpeningDecisionMock.mockResolvedValue({
        kind: "openingDecision",
        decisionNumber: "OD-1",
        decisionDate: openingDecisionDate,
    });
    findPreviousAwardMock.mockResolvedValue({
        decisionNumber: "AW-1",
        decisionDate: previousDecisionDate,
    });
    renderPdfToBufferMock.mockResolvedValue(Buffer.from("pdf"));
    createGeneratedDocumentMock.mockResolvedValue(success({ documentId }));
    findActiveDocumentMock.mockResolvedValue(null);
    updateIfUnchangedMock.mockResolvedValue(true);
});

describe("generateConcessionaireSelectionDecisionDocumentUseCase", () => {
    describe("success", () => {
        it("renders and persists the first-ranked decision document, then marks the decision ready for signature", async () => {
            // Arrange
            const decision = buildDecision();

            // Act
            const result =
                await generateConcessionaireSelectionDecisionDocumentUseCase(
                    decision as never,
                );

            // Assert
            expectSuccessResult(result);
            const [persistedDocument] = createDocumentMock.mock.calls[0];
            expect(result.value).toEqual({
                concessionaireSelectionDecisionDocumentId: persistedDocument.id,
                documentId,
                concedentOrganizationId,
                procedureId,
            });
            expect(documentPdfMock).toHaveBeenCalledWith({
                viewModel: expect.objectContaining({
                    kind: ConcessionaireSelectionDecisionKind.FirstRanked,
                    openingDecision: {
                        kind: "openingDecision",
                        decisionNumber: "OD-1",
                        decisionDate: openingDecisionDate,
                    },
                }),
            });
            expect(decision.markReadyForSign).toHaveBeenCalledTimes(1);
            expect(createDocumentMock).toHaveBeenCalledTimes(1);
            expect(updateIfUnchangedMock).toHaveBeenCalledWith(decision);
            expect(writeLogMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    procedureId,
                    decisionId: decision.id,
                }),
            );
        });

        it("archives the active document before creating the new one", async () => {
            // Arrange
            const decision = buildDecision();
            const activeDocument = { archive: vi.fn() };
            findActiveDocumentMock.mockResolvedValue(activeDocument);

            // Act
            const result =
                await generateConcessionaireSelectionDecisionDocumentUseCase(
                    decision as never,
                );

            // Assert
            expectSuccessResult(result);
            expect(activeDocument.archive).toHaveBeenCalledTimes(1);
            expect(updateDocumentMock).toHaveBeenCalledWith(activeDocument);
        });

        it("renders a second-ranked decision citing the previous award decision", async () => {
            // Arrange
            const decision = buildDecision({
                kind: ConcessionaireSelectionDecisionKind.SecondRanked,
            });

            // Act
            const result =
                await generateConcessionaireSelectionDecisionDocumentUseCase(
                    decision as never,
                );

            // Assert
            expectSuccessResult(result);
            expect(documentPdfMock).toHaveBeenCalledWith({
                viewModel: expect.objectContaining({
                    kind: ConcessionaireSelectionDecisionKind.SecondRanked,
                    previousAwardDecision: {
                        decisionNumber: "AW-1",
                        decisionDate: previousDecisionDate,
                    },
                }),
            });
        });
    });

    describe("failure", () => {
        it("returns a not-found failure when the procedure does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result =
                await generateConcessionaireSelectionDecisionDocumentUseCase(
                    buildDecision() as never,
                );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(renderPdfToBufferMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure when the concedent does not exist", async () => {
            // Arrange
            getConcedentMock.mockResolvedValue(null);

            // Act
            const result =
                await generateConcessionaireSelectionDecisionDocumentUseCase(
                    buildDecision() as never,
                );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(createGeneratedDocumentMock).not.toHaveBeenCalled();
        });

        it("returns a not-ready failure when the awarded participant is still missing", async () => {
            // Arrange
            const decision = buildDecision({ awardedParticipant: null });

            // Act
            const result =
                await generateConcessionaireSelectionDecisionDocumentUseCase(
                    decision as never,
                );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors
                    .concessionaireSelectionDecisionNotReadyForDownload,
            );
            expect(createGeneratedDocumentMock).not.toHaveBeenCalled();
        });

        it("returns a not-ready failure for a first-ranked decision without its commission data", async () => {
            // Arrange
            const decision = buildDecision({ commissionProtocolNumber: null });

            // Act
            const result =
                await generateConcessionaireSelectionDecisionDocumentUseCase(
                    decision as never,
                );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(createGeneratedDocumentMock).not.toHaveBeenCalled();
        });

        it("returns a not-ready failure for a second-ranked decision without its award reason", async () => {
            // Arrange
            const decision = buildDecision({
                kind: ConcessionaireSelectionDecisionKind.SecondRanked,
                secondRankAwardReason: null,
            });

            // Act
            const result =
                await generateConcessionaireSelectionDecisionDocumentUseCase(
                    decision as never,
                );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(createGeneratedDocumentMock).not.toHaveBeenCalled();
        });

        it("returns the document failure without persisting anything", async () => {
            // Arrange
            const rejection = {
                isSuccess: false as const,
                error: {
                    kind: failureKind.validation,
                    messageKeyword: str.procedures.errors.notFound,
                },
            };
            createGeneratedDocumentMock.mockResolvedValue(rejection);

            // Act
            const result =
                await generateConcessionaireSelectionDecisionDocumentUseCase(
                    buildDecision() as never,
                );

            // Assert
            expect(result).toBe(rejection);
            expect(createDocumentMock).not.toHaveBeenCalled();
        });

        it("deletes the rendered document and returns the failure when the document record is invalid", async () => {
            // Arrange
            createGeneratedDocumentMock.mockResolvedValue(
                success({ documentId: "not-a-uuid" }),
            );

            // Act
            const result =
                await generateConcessionaireSelectionDecisionDocumentUseCase(
                    buildDecision() as never,
                );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["documentId"]],
            });
            expect(deleteDocumentMock).toHaveBeenCalledWith("not-a-uuid");
            expect(createDocumentMock).not.toHaveBeenCalled();
        });

        it("reports a state failure and deletes the document when the decision changed meanwhile", async () => {
            // Arrange
            updateIfUnchangedMock.mockResolvedValue(false);

            // Act
            const result =
                await generateConcessionaireSelectionDecisionDocumentUseCase(
                    buildDecision() as never,
                );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.invalidStatusTransition,
            );
            expect(deleteDocumentMock).toHaveBeenCalledWith(documentId);
            expect(writeLogMock).not.toHaveBeenCalled();
        });

        it("deletes the document and rethrows an unexpected persistence error", async () => {
            // Arrange
            const databaseError = new Error("connection reset");
            createDocumentMock.mockRejectedValue(databaseError);

            // Act
            const generating =
                generateConcessionaireSelectionDecisionDocumentUseCase(
                    buildDecision() as never,
                );

            // Assert
            await expect(generating).rejects.toBe(databaseError);
            expect(deleteDocumentMock).toHaveBeenCalledWith(documentId);
        });
    });
});
