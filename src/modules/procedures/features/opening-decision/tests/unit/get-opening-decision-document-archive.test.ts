import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import type { OpeningDecision } from "../../domain/opening-decision";

const {
    findReferenceByIdMock,
    findOpeningDecisionMock,
    findNameAndScopeByIdMock,
    buildArchiveMock,
} = vi.hoisted(() => ({
    findReferenceByIdMock: vi.fn(),
    findOpeningDecisionMock: vi.fn(),
    findNameAndScopeByIdMock: vi.fn(),
    buildArchiveMock: vi.fn(),
}));

vi.mock("@/building-blocks/document", () => ({
    documentService: { findNameAndScopeById: findNameAndScopeByIdMock },
}));
vi.mock("../../../../decision-download-archive", () => ({
    buildDecisionDownloadArchive: buildArchiveMock,
}));
vi.mock(
    "../../infrastructure/opening-decision-document-read-only-repository",
    () => ({
        openingDecisionDocumentReadOnlyRepository: {
            findReferenceById: findReferenceByIdMock,
        },
    }),
);
vi.mock("../../infrastructure/opening-decision-repository", () => ({
    openingDecisionRepository: { findById: findOpeningDecisionMock },
}));

const { getOpeningDecisionDocumentArchive } = await import(
    "../../application/get-opening-decision-document-archive/get-opening-decision-document-archive"
);

const openingDecisionDocumentId = createUuid();
const openingDecisionId = createUuid();
const documentId = createUuid();
const publicationDocumentId = createUuid();
const archive = { entries: [] };

const authorizeManagementMock = vi.fn();

function reference() {
    return {
        openingDecisionId,
        documentId,
        publicationDocumentId,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    findReferenceByIdMock.mockResolvedValue(reference());
    findOpeningDecisionMock.mockResolvedValue({
        id: openingDecisionId,
    } as OpeningDecision);
    findNameAndScopeByIdMock.mockResolvedValue({ name: "decision.pdf" });
    buildArchiveMock.mockResolvedValue(archive);
});

describe("getOpeningDecisionDocumentArchive", () => {
    describe("failure", () => {
        it("reports a document reference that does not exist", async () => {
            // Arrange
            findReferenceByIdMock.mockResolvedValue(null);

            // Act
            const result = await getOpeningDecisionDocumentArchive({
                openingDecisionDocumentId,
                authorizeManagement: authorizeManagementMock,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(authorizeManagementMock).not.toHaveBeenCalled();
            expect(buildArchiveMock).not.toHaveBeenCalled();
        });

        it("reports a decision or decision document that no longer exists", async () => {
            // Arrange
            findNameAndScopeByIdMock.mockResolvedValue(null);

            // Act
            const result = await getOpeningDecisionDocumentArchive({
                openingDecisionDocumentId,
                authorizeManagement: authorizeManagementMock,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(authorizeManagementMock).not.toHaveBeenCalled();
            expect(buildArchiveMock).not.toHaveBeenCalled();
        });
    });

    describe("success", () => {
        it("authorizes management of the decision and builds the archive from its documents", async () => {
            // Arrange
            const openingDecision = {
                id: openingDecisionId,
            } as OpeningDecision;
            findOpeningDecisionMock.mockResolvedValue(openingDecision);

            // Act
            const result = await getOpeningDecisionDocumentArchive({
                openingDecisionDocumentId,
                authorizeManagement: authorizeManagementMock,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toBe(archive);
            expect(authorizeManagementMock).toHaveBeenCalledWith(
                openingDecision,
            );
            expect(buildArchiveMock).toHaveBeenCalledWith({
                decisionFileName: "decision.pdf",
                decisionDocumentId: documentId,
                publicationDocumentId,
                decisionScopeId: openingDecisionId,
            });
        });
    });
});
