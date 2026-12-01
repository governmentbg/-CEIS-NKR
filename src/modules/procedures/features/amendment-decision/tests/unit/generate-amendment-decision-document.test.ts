import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const {
    renderPdfToBufferMock,
    amendmentDecisionDocumentPdfMock,
    getProcedureMock,
    getConcedentOrganizationNameAndTypeMock,
    getProcedureOfficialIdMock,
    resolveSnapshotMock,
    storeSnapshotMock,
    compensateMock,
    createGeneratedDocumentMock,
    findActiveDocumentMock,
    updateDocumentMock,
    createDocumentMock,
    updateDecisionMock,
    writeLogMock,
} = vi.hoisted(() => ({
    renderPdfToBufferMock: vi.fn(),
    amendmentDecisionDocumentPdfMock: vi.fn(),
    getProcedureMock: vi.fn(),
    getConcedentOrganizationNameAndTypeMock: vi.fn(),
    getProcedureOfficialIdMock: vi.fn(),
    resolveSnapshotMock: vi.fn(),
    storeSnapshotMock: vi.fn(),
    compensateMock: vi.fn(),
    createGeneratedDocumentMock: vi.fn(),
    findActiveDocumentMock: vi.fn(),
    updateDocumentMock: vi.fn(),
    createDocumentMock: vi.fn(),
    updateDecisionMock: vi.fn(),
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
    },
}));

vi.mock("@/modules/core/contract", () => ({
    getConcedentOrganizationNameAndType:
        getConcedentOrganizationNameAndTypeMock,
}));

vi.mock("../../documents/amendment-decision-document.pdf", () => ({
    AmendmentDecisionDocumentPdf: amendmentDecisionDocumentPdfMock,
}));

vi.mock("../../../../decision-publication-snapshot", () => ({
    storeDecisionPublicationSnapshot: storeSnapshotMock,
    compensateFailedDocumentPersistence: compensateMock,
}));

vi.mock("../../../procedure", () => ({
    getProcedure: getProcedureMock,
}));

vi.mock(
    "../../../procedure-publication/application/resolve-decision-publication-snapshot/resolve-decision-publication-snapshot",
    () => ({
        resolveAmendmentDecisionPublicationSnapshot: resolveSnapshotMock,
    }),
);

vi.mock(
    "../../application/get-procedure-official-id/get-procedure-official-id",
    () => ({
        getProcedureOfficialId: getProcedureOfficialIdMock,
    }),
);

vi.mock("../../infrastructure/amendment-decision-document-repository", () => ({
    amendmentDecisionDocumentRepository: {
        findActive: findActiveDocumentMock,
        update: updateDocumentMock,
        create: createDocumentMock,
    },
}));

vi.mock("../../infrastructure/amendment-decision-repository", () => ({
    amendmentDecisionRepository: {
        update: updateDecisionMock,
    },
}));

import { generateAmendmentDecisionDocumentUseCase } from "../../application/generate-amendment-decision-document/generate-amendment-decision-document";
import { AmendmentDecision } from "../../domain/amendment-decision";
import { AmendmentDecisionLegalBasis } from "../../domain/amendment-decision-legal-basis";
import { AmendmentDecisionStatus } from "../../domain/amendment-decision-status";

const procedureId = createUuid();
const concedentOrganizationId = createUuid();
const documentId = createUuid();
const publicationDocumentId = createUuid();
const snapshot = { formKey: "bg:amendment-notice" };

type DecisionOptions = {
    readonly status?: AmendmentDecisionStatus;
    readonly hasDocumentationChanges?: boolean | null;
};

function buildAmendmentDecision({
    status = AmendmentDecisionStatus.ReadyForDownload,
    hasDocumentationChanges = false,
}: DecisionOptions = {}): AmendmentDecision {
    return new AmendmentDecision({
        id: createUuid(),
        procedureId,
        status,
        legalBasisCorrection: [AmendmentDecisionLegalBasis.Art79_4_5],
        additionalLegalBasis: "Additional basis",
        factualCircumstances: "Circumstances",
        hasDocumentationChanges,
        documentationChanges: [],
        additionalDispositiveItems: [],
        signatoryName: "Signatory",
        signedAmendmentDecisionDocumentId: null,
        decisionNumber: null,
        decisionDate: null,
    });
}

function givenHappyPath(): void {
    getProcedureMock.mockResolvedValue({
        id: procedureId,
        concedentOrganizationId,
        isJointProcedure: false,
        concessionName: "Sunny Beach",
    });
    getConcedentOrganizationNameAndTypeMock.mockResolvedValue({
        concedentName: "Varna Municipality",
        concedentType: ConcedentType.Municipal,
    });
    getProcedureOfficialIdMock.mockResolvedValue("00042-2026-0001");
    renderPdfToBufferMock.mockResolvedValue(Buffer.from("pdf"));
    resolveSnapshotMock.mockResolvedValue(success(snapshot));
    createGeneratedDocumentMock.mockResolvedValue(success({ documentId }));
    storeSnapshotMock.mockResolvedValue(
        success({ publicationDocumentId, createdDocumentIds: [] }),
    );
    findActiveDocumentMock.mockResolvedValue(null);
}

beforeEach(() => {
    vi.clearAllMocks();
    givenHappyPath();
});

describe("generateAmendmentDecisionDocumentUseCase", () => {
    describe("success", () => {
        it("renders and persists the decision document and returns its identifiers", async () => {
            // Arrange
            const decision = buildAmendmentDecision();

            // Act
            const result =
                await generateAmendmentDecisionDocumentUseCase(decision);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                amendmentDecisionDocumentId: expect.any(String),
                documentId,
                concedentOrganizationId,
                procedureId,
            });
            expect(createGeneratedDocumentMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    contentType: "application/pdf",
                    scopeId: decision.id,
                }),
            );
            expect(createDocumentMock).toHaveBeenCalledTimes(1);
            expect(writeLogMock).toHaveBeenCalledWith({
                procedureId,
                decisionId: decision.id,
                decisionDocumentId: result.value.amendmentDecisionDocumentId,
            });
        });

        it("archives the previously active document and advances the decision to ready-for-sign", async () => {
            // Arrange
            const decision = buildAmendmentDecision();
            const activeDocument = { archive: vi.fn() };
            findActiveDocumentMock.mockResolvedValue(activeDocument);

            // Act
            const result =
                await generateAmendmentDecisionDocumentUseCase(decision);

            // Assert
            expectSuccessResult(result);
            expect(activeDocument.archive).toHaveBeenCalledTimes(1);
            expect(updateDocumentMock).toHaveBeenCalledWith(activeDocument);
            expect(updateDecisionMock).toHaveBeenCalledWith(decision);
            expect(decision.status).toBe(AmendmentDecisionStatus.ReadyForSign);
        });

        it("renders the decision without documentation changes when the decision has no flag for them", async () => {
            // Arrange
            const decision = buildAmendmentDecision({
                hasDocumentationChanges: null,
            });

            // Act
            await generateAmendmentDecisionDocumentUseCase(decision);

            // Assert
            expect(amendmentDecisionDocumentPdfMock).toHaveBeenCalledWith({
                viewModel: expect.objectContaining({
                    hasDocumentationChanges: false,
                }),
            });
        });
    });

    describe("failure", () => {
        it("returns the gate failure when the decision cannot yet generate a document", async () => {
            // Arrange
            const decision = buildAmendmentDecision({
                status: AmendmentDecisionStatus.Draft,
            });

            // Act
            const result =
                await generateAmendmentDecisionDocumentUseCase(decision);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.amendmentDecisionNotReadyForDownload,
            );
            expect(getProcedureMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure when the procedure does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const result = await generateAmendmentDecisionDocumentUseCase(
                buildAmendmentDecision(),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(createGeneratedDocumentMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure when the concedent does not exist", async () => {
            // Arrange
            getConcedentOrganizationNameAndTypeMock.mockResolvedValue(null);

            // Act
            const result = await generateAmendmentDecisionDocumentUseCase(
                buildAmendmentDecision(),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(createGeneratedDocumentMock).not.toHaveBeenCalled();
        });

        it("returns a state failure when the registry file number is missing", async () => {
            // Arrange
            getProcedureOfficialIdMock.mockResolvedValue(null);

            // Act
            const result = await generateAmendmentDecisionDocumentUseCase(
                buildAmendmentDecision(),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.missingRegistryFileNumber,
            );
            expect(createGeneratedDocumentMock).not.toHaveBeenCalled();
        });

        it("returns the snapshot failure without creating a document", async () => {
            // Arrange
            const rejection = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notFound,
            });
            resolveSnapshotMock.mockResolvedValue(rejection);

            // Act
            const result = await generateAmendmentDecisionDocumentUseCase(
                buildAmendmentDecision(),
            );

            // Assert
            expect(result).toBe(rejection);
            expect(createGeneratedDocumentMock).not.toHaveBeenCalled();
        });

        it("refuses to generate a decision whose procedure has no publication to attach", async () => {
            // Arrange
            resolveSnapshotMock.mockResolvedValue(success(null));

            // Act
            const result = await generateAmendmentDecisionDocumentUseCase(
                buildAmendmentDecision(),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.decisionRequiresPublication,
            );
            expect(createGeneratedDocumentMock).not.toHaveBeenCalled();
        });

        it("returns the document failure without persisting anything", async () => {
            // Arrange
            const rejection = failure({
                kind: failureKind.validation,
                messageKeyword: str.procedures.errors.notFound,
            });
            createGeneratedDocumentMock.mockResolvedValue(rejection);

            // Act
            const result = await generateAmendmentDecisionDocumentUseCase(
                buildAmendmentDecision(),
            );

            // Assert
            expect(result).toBe(rejection);
            expect(storeSnapshotMock).not.toHaveBeenCalled();
            expect(createDocumentMock).not.toHaveBeenCalled();
        });

        it("compensates the rendered document and returns the failure when the publication snapshot cannot be stored", async () => {
            // Arrange
            const rejection = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notFound,
            });
            storeSnapshotMock.mockResolvedValue(rejection);

            // Act
            const result = await generateAmendmentDecisionDocumentUseCase(
                buildAmendmentDecision(),
            );

            // Assert
            expect(result).toBe(rejection);
            expect(compensateMock).toHaveBeenCalledWith([documentId]);
            expect(createDocumentMock).not.toHaveBeenCalled();
        });

        it("compensates every created document and returns the failure when the decision document is invalid", async () => {
            // Arrange
            createGeneratedDocumentMock.mockResolvedValue(
                success({ documentId: "not-a-uuid" }),
            );

            // Act
            const result = await generateAmendmentDecisionDocumentUseCase(
                buildAmendmentDecision(),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["documentId"]],
            });
            expect(compensateMock).toHaveBeenCalledWith(["not-a-uuid"]);
            expect(createDocumentMock).not.toHaveBeenCalled();
        });

        it("compensates the created documents and rethrows when the persistence transaction fails", async () => {
            // Arrange
            const persistenceError = new Error("database unavailable");
            createDocumentMock.mockRejectedValue(persistenceError);

            // Act
            const generating = generateAmendmentDecisionDocumentUseCase(
                buildAmendmentDecision(),
            );

            // Assert
            await expect(generating).rejects.toBe(persistenceError);
            expect(compensateMock).toHaveBeenCalledWith([documentId]);
        });
    });
});
