import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    archiveMock,
    createDocumentMock,
    deleteDocumentMock,
    documentTransactionMock,
    renderPdfMock,
    writeLogMock,
} = vi.hoisted(() => ({
    archiveMock: vi.fn(),
    createDocumentMock: vi.fn(),
    deleteDocumentMock: vi.fn(),
    documentTransactionMock: vi.fn(),
    renderPdfMock: vi.fn(),
    writeLogMock: vi.fn(),
}));

vi.mock("@/building-blocks/application-log", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("@/building-blocks/application-log")
    >()),
    prepareCurrentUserOperationLog: vi.fn(async () => writeLogMock),
}));
vi.mock("@/building-blocks/document", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/building-blocks/document")>()),
    documentService: {
        createGeneratedDocument: createDocumentMock,
        deleteById: deleteDocumentMock,
    },
}));
vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        executeInTransaction: documentTransactionMock,
    }),
);
vi.mock("@/building-blocks/pdf", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/building-blocks/pdf")>()),
    renderPdfToBuffer: renderPdfMock,
}));
vi.mock("@/modules/core/contract", () => ({
    getConcedentOrganizationNameAndType: vi.fn(),
}));
vi.mock("../../../opening-decision", () => ({
    getProcedureOpeningAct: vi.fn(),
}));
vi.mock("../../../procedure", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../../procedure")>()),
    getProcedure: vi.fn(),
}));
vi.mock(
    "../../../procedure-publication/application/get-published-procedure-notices/get-published-procedure-notices",
    () => ({ getPublishedProcedureNotices: vi.fn() }),
);
vi.mock("../../documents/termination-decision-document.pdf", () => ({
    TerminationDecisionDocumentPdf: vi.fn(() => "pdf-element"),
}));
vi.mock(
    "../../infrastructure/termination-decision-document-repository",
    () => ({
        terminationDecisionDocumentRepository: {
            create: vi.fn(),
            findActiveByType: vi.fn(),
            update: vi.fn(),
        },
    }),
);
vi.mock("../../infrastructure/termination-decision-repository", () => ({
    terminationDecisionRepository: { update: vi.fn() },
}));

import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { getConcedentOrganizationNameAndType } from "@/modules/core/contract";
import { getProcedureOpeningAct } from "../../../opening-decision";
import { getProcedure } from "../../../procedure";
import { getPublishedProcedureNotices } from "../../../procedure-publication/application/get-published-procedure-notices/get-published-procedure-notices";
import { generateTerminationDecisionDocumentUseCase } from "../../application/generate-termination-decision-document/generate-termination-decision-document";
import { TerminationDecisionDocumentPdf } from "../../documents/termination-decision-document.pdf";
import { TerminationDecision } from "../../domain/termination-decision";
import { TerminationDecisionDocumentType } from "../../domain/termination-decision-document-type";
import { TerminationDecisionStatus } from "../../domain/termination-decision-status";
import { TerminationDecisionType } from "../../domain/termination-decision-type";
import { TerminationLegalBasis } from "../../domain/termination-legal-basis";
import { terminationDecisionDocumentRepository } from "../../infrastructure/termination-decision-document-repository";
import { terminationDecisionRepository } from "../../infrastructure/termination-decision-repository";

const getProcedureMock = vi.mocked(getProcedure);
const getConcedentMock = vi.mocked(getConcedentOrganizationNameAndType);
const getOpeningDecisionMock = vi.mocked(getProcedureOpeningAct);
const getNoticesMock = vi.mocked(getPublishedProcedureNotices);
const findActiveByTypeMock = vi.mocked(
    terminationDecisionDocumentRepository.findActiveByType,
);
const createDocumentRecordMock = vi.mocked(
    terminationDecisionDocumentRepository.create,
);
const updateDocumentRecordMock = vi.mocked(
    terminationDecisionDocumentRepository.update,
);
const updateDecisionMock = vi.mocked(terminationDecisionRepository.update);
const pdfElementMock = vi.mocked(TerminationDecisionDocumentPdf);

const terminationDecisionId = "019ee082-2000-7000-a92b-02af505a2bb6";
const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const concedentOrganizationId = "019ee082-1de6-7000-a92b-01af505a2bb1";
const documentId = "019ee082-3000-7000-a92b-03af505a2bb6";
const documentType = TerminationDecisionDocumentType.CouncilApproval;

function buildDecision(
    overrides: Partial<{
        status: TerminationDecisionStatus;
    }> = {},
): TerminationDecision {
    return new TerminationDecision({
        id: terminationDecisionId,
        procedureId,
        isForProcedureAboveEuropeanThreshold: false,
        isForOpenProcedure: true,
        status: TerminationDecisionStatus.ReadyForApproval,
        terminationDecisionType:
            TerminationDecisionType.TerminateAndRepeatProcedure,
        terminationLegalBasis: TerminationLegalBasis.Art117_1_1,
        additionalLegalBasis: null,
        factualCircumstances: "Факти",
        motives: "Мотиви",
        additionalDispositiveItems: [],
        newProcedureConcessionName: null,
        newProcedureOpeningNoticeType: null,
        hasContractEntryConditions: null,
        contractEntryConditions: [],
        repeatProcedureConditionType: null,
        openingNoticeChanges: [
            {
                noticeSectionReference: "II.1.1",
                oldText: "стар",
                newText: "нов",
            },
        ],
        documentationChanges: [
            {
                documentSectionReference: "III.2",
                oldText: "стара",
                newText: "нова",
            },
        ],
        approvalActAuthority: null,
        approvalActNumber: null,
        approvalActDate: null,
        signatoryName: null,
        signedTerminationDecisionDocumentId: null,
        decisionNumber: null,
        decisionDate: null,
        ...overrides,
    });
}

const procedure = {
    id: procedureId,
    concedentOrganizationId,
    concessionName: "Концесия за морски плаж",
    publicationOwningProcedureId: null,
    ensureNotAwaitingEnrichment: () => success(),
};

function arrangeHappyPath(): void {
    getProcedureMock.mockResolvedValue(procedure as never);
    getConcedentMock.mockResolvedValue({
        concedentName: "Община Бургас",
        concedentType: "municipal",
    } as never);
    getOpeningDecisionMock.mockResolvedValue(null as never);
    getNoticesMock.mockResolvedValue({
        openingNotice: null,
        correctionNotices: [],
    } as never);
    renderPdfMock.mockResolvedValue(Buffer.from("pdf"));
    createDocumentMock.mockResolvedValue(success({ documentId }));
    findActiveByTypeMock.mockResolvedValue(null as never);
}

beforeEach(() => {
    vi.clearAllMocks();
    documentTransactionMock.mockImplementation((work: () => Promise<unknown>) =>
        work(),
    );
    deleteDocumentMock.mockResolvedValue(undefined);
    arrangeHappyPath();
});

describe("generateTerminationDecisionDocumentUseCase", () => {
    describe("success", () => {
        it("generates the council approval document, archives the previous one and advances the decision to sent for approval", async () => {
            // Arrange
            const previousDocument = { archive: archiveMock };
            findActiveByTypeMock.mockResolvedValue(previousDocument as never);
            const decision = buildDecision();

            // Act
            const result = await generateTerminationDecisionDocumentUseCase(
                decision,
                documentType,
            );

            // Assert
            expect(result).toEqual({
                isSuccess: true,
                value: {
                    terminationDecisionDocumentId: expect.any(String),
                    documentId,
                    concedentOrganizationId,
                    procedureId,
                },
            });
            expect(pdfElementMock).toHaveBeenCalledWith({
                viewModel: expect.objectContaining({
                    openingNoticeChanges: [
                        {
                            sectionReference: "II.1.1",
                            oldText: "стар",
                            newText: "нов",
                        },
                    ],
                    documentationChanges: [
                        {
                            sectionReference: "III.2",
                            oldText: "стара",
                            newText: "нова",
                        },
                    ],
                }),
            });
            expect(archiveMock).toHaveBeenCalledTimes(1);
            expect(updateDocumentRecordMock).toHaveBeenCalledWith(
                previousDocument,
            );
            expect(createDocumentRecordMock).toHaveBeenCalledTimes(1);
            expect(decision.status).toBe(
                TerminationDecisionStatus.SentForApproval,
            );
            expect(updateDecisionMock).toHaveBeenCalledWith(decision);
            expect(writeLogMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    procedureId,
                    decisionId: terminationDecisionId,
                    documentType,
                }),
            );
            expect(deleteDocumentMock).not.toHaveBeenCalled();
        });

        it("includes the procedure's opening decision number and date in the document", async () => {
            // Arrange
            const openingDecisionNumber = "РД-14/2026";
            const openingDecisionDate = new Date("2026-03-10T00:00:00.000Z");
            getOpeningDecisionMock.mockResolvedValue({
                kind: "openingDecision",
                decisionNumber: openingDecisionNumber,
                decisionDate: openingDecisionDate,
            } as never);

            // Act
            await generateTerminationDecisionDocumentUseCase(
                buildDecision(),
                documentType,
            );

            // Assert
            expect(pdfElementMock).toHaveBeenCalledWith({
                viewModel: expect.objectContaining({
                    openingDecision: {
                        kind: "openingDecision",
                        decisionNumber: openingDecisionNumber,
                        decisionDate: openingDecisionDate,
                    },
                }),
            });
        });
    });

    describe("failure", () => {
        it("responds not found when the procedure of the decision does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result = await generateTerminationDecisionDocumentUseCase(
                buildDecision(),
                documentType,
            );

            // Assert
            expect(result).toMatchObject({
                error: { kind: failureKind.notFound },
            });
            expect(createDocumentMock).not.toHaveBeenCalled();
        });

        it("responds not found when the concedent of the procedure does not exist", async () => {
            // Arrange
            getConcedentMock.mockResolvedValue(null);

            // Act
            const result = await generateTerminationDecisionDocumentUseCase(
                buildDecision(),
                documentType,
            );

            // Assert
            expect(result).toMatchObject({
                error: { kind: failureKind.notFound },
            });
            expect(renderPdfMock).not.toHaveBeenCalled();
        });

        it("refuses to generate a document for a signed decision", async () => {
            // Arrange
            const decision = buildDecision({
                status: TerminationDecisionStatus.Signed,
            });

            // Act
            const result = await generateTerminationDecisionDocumentUseCase(
                decision,
                documentType,
            );

            // Assert
            expect(result).toMatchObject({
                error: { kind: failureKind.state },
            });
            expect(createDocumentRecordMock).not.toHaveBeenCalled();
        });

        it("returns the document storage failure without persisting anything", async () => {
            // Arrange
            const storageFailure = failure({
                kind: failureKind.state,
                messageKeyword: "documents.storageUnavailable",
            });
            createDocumentMock.mockResolvedValue(storageFailure as never);

            // Act
            const result = await generateTerminationDecisionDocumentUseCase(
                buildDecision(),
                documentType,
            );

            // Assert
            expect(result).toBe(storageFailure);
            expect(documentTransactionMock).not.toHaveBeenCalled();
        });

        it("removes the stored document and returns the failure when the document record is invalid", async () => {
            // Arrange
            createDocumentMock.mockResolvedValue(
                success({ documentId: "not-a-uuid" }),
            );
            deleteDocumentMock.mockRejectedValue(new Error("blob gone"));

            // Act
            const result = await generateTerminationDecisionDocumentUseCase(
                buildDecision(),
                documentType,
            );

            // Assert
            expect(result).toMatchObject({
                error: { kind: failureKind.validation },
            });
            expect(deleteDocumentMock).toHaveBeenCalledWith("not-a-uuid");
            expect(documentTransactionMock).not.toHaveBeenCalled();
        });

        it("removes the stored document and rethrows when the write transaction fails", async () => {
            // Arrange
            const writeError = new Error("connection lost");
            documentTransactionMock.mockRejectedValue(writeError);

            // Act
            const responsePromise = generateTerminationDecisionDocumentUseCase(
                buildDecision(),
                documentType,
            );

            // Assert
            await expect(responsePromise).rejects.toBe(writeError);
            expect(deleteDocumentMock).toHaveBeenCalledWith(documentId);
        });
    });
});
