import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { createUuid } from "@/building-blocks/domain/ids";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    OpeningDecision,
    type OpeningDecisionProps,
} from "../../domain/opening-decision";
import { OpeningDecisionAnnouncementType } from "../../domain/opening-decision-announcement-type";
import { OpeningDecisionDocumentType } from "../../domain/opening-decision-document-type";
import { OpeningDecisionStatus } from "../../domain/opening-decision-status";

const {
    getProcedureMock,
    getConcedentMock,
    resolveSnapshotMock,
    storeSnapshotMock,
    compensateMock,
    renderPdfMock,
    documentPdfMock,
    createGeneratedDocumentMock,
    findActiveByTypeMock,
    documentRepositoryUpdateMock,
    documentRepositoryCreateMock,
    decisionRepositoryUpdateMock,
    executeInTransactionMock,
    writeLogMock,
} = vi.hoisted(() => ({
    getProcedureMock: vi.fn(),
    getConcedentMock: vi.fn(),
    resolveSnapshotMock: vi.fn(),
    storeSnapshotMock: vi.fn(),
    compensateMock: vi.fn(),
    renderPdfMock: vi.fn(),
    documentPdfMock: vi.fn(),
    createGeneratedDocumentMock: vi.fn(),
    findActiveByTypeMock: vi.fn(),
    documentRepositoryUpdateMock: vi.fn(),
    documentRepositoryCreateMock: vi.fn(),
    decisionRepositoryUpdateMock: vi.fn(),
    executeInTransactionMock: vi.fn(),
    writeLogMock: vi.fn(),
}));

vi.mock("@/building-blocks/application-log", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("@/building-blocks/application-log")
    >()),
    prepareCurrentUserOperationLog: vi.fn(async () => writeLogMock),
}));
vi.mock("@/building-blocks/document", () => ({
    documentService: { createGeneratedDocument: createGeneratedDocumentMock },
}));
vi.mock(
    "@/building-blocks/infrastructure/database",
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import("@/building-blocks/infrastructure/database")
        >()),
        executeInTransaction: executeInTransactionMock,
    }),
);
vi.mock("@/building-blocks/pdf", () => ({ renderPdfToBuffer: renderPdfMock }));
vi.mock("@/modules/core/contract", () => ({
    getConcedentOrganizationNameAndType: getConcedentMock,
}));
vi.mock("../../../../decision-publication-snapshot", () => ({
    compensateFailedDocumentPersistence: compensateMock,
    storeDecisionPublicationSnapshot: storeSnapshotMock,
}));
vi.mock("../../../procedure", () => ({ getProcedure: getProcedureMock }));
vi.mock(
    "../../../procedure-publication/application/resolve-decision-publication-snapshot/resolve-decision-publication-snapshot",
    () => ({ resolveOpeningDecisionPublicationSnapshot: resolveSnapshotMock }),
);
vi.mock("../../documents/opening-decision-document.pdf", () => ({
    OpeningDecisionDocumentPdf: documentPdfMock,
}));
vi.mock("../../infrastructure/opening-decision-document-repository", () => ({
    openingDecisionDocumentRepository: {
        findActiveByType: findActiveByTypeMock,
        update: documentRepositoryUpdateMock,
        create: documentRepositoryCreateMock,
    },
}));
vi.mock("../../infrastructure/opening-decision-repository", () => ({
    openingDecisionRepository: { update: decisionRepositoryUpdateMock },
}));

const { generateOpeningDecisionDocumentUseCase } = await import(
    "../../application/generate-opening-decision-document/generate-opening-decision-document"
);

const procedureId = createUuid();
const concedentOrganizationId = createUuid();
const openingDecisionId = createUuid();
const documentId = createUuid();
const publicationDocumentId = createUuid();

function buildProps(
    overrides: Partial<OpeningDecisionProps> = {},
): OpeningDecisionProps {
    return {
        id: openingDecisionId,
        procedureId,
        isForProcedureAboveEuropeanThreshold: true,
        status: OpeningDecisionStatus.ReadyForApproval,
        announcementType: OpeningDecisionAnnouncementType.National,
        additionalLegalBasis: null,
        hasEntryConditions: false,
        entryConditions: [],
        additionalOperativeClauses: [],
        approvalActAuthority: null,
        approvalActNumber: null,
        approvalActDate: null,
        signatoryName: null,
        signedOpeningDecisionDocumentId: null,
        decisionNumber: null,
        decisionDate: null,
        ...overrides,
    };
}

const publicationSnapshotFixture = { noticeVersionIdentifier: "notice-1-01" };

function procedureFixture() {
    return {
        id: procedureId,
        concedentOrganizationId,
        isJointProcedure: false,
        concessionName: "Coastal parking",
        concedentName: "Mayor of Burgas, as the procedure states it",
    };
}

function concedentFixture() {
    return {
        concedentType: ConcedentType.Municipal,
        organizationName: "Municipality of Burgas",
        concedentName: "Mayor of the Municipality of Burgas",
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    getProcedureMock.mockResolvedValue(procedureFixture());
    getConcedentMock.mockResolvedValue(concedentFixture());
    resolveSnapshotMock.mockResolvedValue(success(publicationSnapshotFixture));
    renderPdfMock.mockResolvedValue(Buffer.from("pdf"));
    createGeneratedDocumentMock.mockResolvedValue(success({ documentId }));
    storeSnapshotMock.mockResolvedValue(
        success({ publicationDocumentId, createdDocumentIds: [] }),
    );
    findActiveByTypeMock.mockResolvedValue(null);
    executeInTransactionMock.mockImplementation(
        async <T>(work: () => Promise<T>) => work(),
    );
});

describe("generateOpeningDecisionDocumentUseCase", () => {
    describe("failure", () => {
        it("reports a procedure that no longer exists", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);
            const openingDecision = new OpeningDecision(buildProps());

            // Act
            const result = await generateOpeningDecisionDocumentUseCase(
                openingDecision,
                OpeningDecisionDocumentType.PreliminaryControl,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(createGeneratedDocumentMock).not.toHaveBeenCalled();
        });

        it("reports a concedent organization that no longer exists", async () => {
            // Arrange
            getConcedentMock.mockResolvedValue(null);
            const openingDecision = new OpeningDecision(buildProps());

            // Act
            const result = await generateOpeningDecisionDocumentUseCase(
                openingDecision,
                OpeningDecisionDocumentType.PreliminaryControl,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(getConcedentMock).toHaveBeenCalledWith(
                concedentOrganizationId,
            );
            expect(createGeneratedDocumentMock).not.toHaveBeenCalled();
        });

        it("returns the publication snapshot failure without rendering a stored document", async () => {
            // Arrange
            const snapshotFailure = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notFound,
            });
            resolveSnapshotMock.mockResolvedValue(snapshotFailure);
            const openingDecision = new OpeningDecision(buildProps());

            // Act
            const result = await generateOpeningDecisionDocumentUseCase(
                openingDecision,
                OpeningDecisionDocumentType.PreliminaryControl,
            );

            // Assert
            expect(result).toBe(snapshotFailure);
            expect(createGeneratedDocumentMock).not.toHaveBeenCalled();
        });

        it("returns the document creation failure without storing a snapshot", async () => {
            // Arrange
            const creationFailure = failure({
                kind: failureKind.state,
                messageKeyword: str.procedures.errors.notFound,
            });
            createGeneratedDocumentMock.mockResolvedValue(creationFailure);
            const openingDecision = new OpeningDecision(buildProps());

            // Act
            const result = await generateOpeningDecisionDocumentUseCase(
                openingDecision,
                OpeningDecisionDocumentType.PreliminaryControl,
            );

            // Assert
            expect(result).toBe(creationFailure);
            expect(storeSnapshotMock).not.toHaveBeenCalled();
        });

        it("compensates the stored document and returns the record failure when it cannot be recorded", async () => {
            // Arrange
            const invalidDocumentId = "not-a-uuid";
            createGeneratedDocumentMock.mockResolvedValue(
                success({ documentId: invalidDocumentId }),
            );
            const openingDecision = new OpeningDecision(buildProps());

            // Act
            const result = await generateOpeningDecisionDocumentUseCase(
                openingDecision,
                OpeningDecisionDocumentType.PreliminaryControl,
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(compensateMock).toHaveBeenCalledWith([invalidDocumentId]);
            expect(documentRepositoryCreateMock).not.toHaveBeenCalled();
        });

        it("compensates the persisted documents and rethrows when the transaction fails", async () => {
            // Arrange
            const transactionError = new Error("database unavailable");
            executeInTransactionMock.mockRejectedValueOnce(transactionError);
            const openingDecision = new OpeningDecision(buildProps());

            // Act
            const act = generateOpeningDecisionDocumentUseCase(
                openingDecision,
                OpeningDecisionDocumentType.PreliminaryControl,
            );

            // Assert
            await expect(act).rejects.toBe(transactionError);
            expect(compensateMock).toHaveBeenCalledWith([documentId]);
            expect(writeLogMock).not.toHaveBeenCalled();
        });
    });

    describe("success", () => {
        it("renders the decision with no entry conditions when the flag is unset and records the generated document", async () => {
            // Arrange
            const openingDecision = new OpeningDecision(
                buildProps({ hasEntryConditions: null }),
            );

            // Act
            const result = await generateOpeningDecisionDocumentUseCase(
                openingDecision,
                OpeningDecisionDocumentType.PreliminaryControl,
            );

            // Assert
            expectSuccessResult(result);
            const [createdDocument] =
                documentRepositoryCreateMock.mock.calls[0];
            expect(result.value).toEqual({
                openingDecisionDocumentId: createdDocument.id,
                documentId,
                concedentOrganizationId,
                procedureId,
            });
            expect(documentPdfMock).toHaveBeenCalledWith({
                viewModel: expect.objectContaining({
                    hasEntryConditions: false,
                    concedentName:
                        "Mayor of Burgas, as the procedure states it",
                }),
            });
            expect(documentRepositoryCreateMock).toHaveBeenCalledTimes(1);
            expect(writeLogMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    documentType:
                        OpeningDecisionDocumentType.PreliminaryControl,
                }),
            );
        });
    });
});
