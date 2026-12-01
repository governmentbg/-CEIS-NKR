import { beforeEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

const {
    findReferenceByIdMock,
    findDecisionByIdMock,
    buildDecisionDownloadArchiveMock,
} = vi.hoisted(() => ({
    findReferenceByIdMock: vi.fn(),
    findDecisionByIdMock: vi.fn(),
    buildDecisionDownloadArchiveMock: vi.fn(),
}));

vi.mock("../../../../decision-download-archive", () => ({
    buildDecisionDownloadArchive: buildDecisionDownloadArchiveMock,
}));

vi.mock(
    "../../infrastructure/amendment-decision-document-read-only-repository",
    () => ({
        amendmentDecisionDocumentReadOnlyRepository: {
            findReferenceById: findReferenceByIdMock,
        },
    }),
);

vi.mock("../../infrastructure/amendment-decision-repository", () => ({
    amendmentDecisionRepository: {
        findById: findDecisionByIdMock,
    },
}));

import { getAmendmentDecisionDocumentArchive } from "../../application/get-amendment-decision-document-archive/get-amendment-decision-document-archive";

const amendmentDecisionDocumentId = createUuid();
const amendmentDecisionId = createUuid();
const reference = {
    amendmentDecisionId,
    documentId: createUuid(),
    publicationDocumentId: createUuid(),
};
const archive = { entries: [] };

beforeEach(() => {
    vi.clearAllMocks();
    findReferenceByIdMock.mockResolvedValue(reference);
    findDecisionByIdMock.mockResolvedValue({ id: amendmentDecisionId });
    buildDecisionDownloadArchiveMock.mockResolvedValue(archive);
});

describe("getAmendmentDecisionDocumentArchive", () => {
    describe("success", () => {
        it("authorizes the caller against the decision and builds the archive of its document", async () => {
            // Arrange
            const authorizeManagement = vi.fn().mockResolvedValue(undefined);

            // Act
            const result = await getAmendmentDecisionDocumentArchive({
                amendmentDecisionDocumentId,
                authorizeManagement,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toBe(archive);
            expect(authorizeManagement).toHaveBeenCalledWith({
                id: amendmentDecisionId,
            });
            expect(buildDecisionDownloadArchiveMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    decisionDocumentId: reference.documentId,
                    publicationDocumentId: reference.publicationDocumentId,
                    decisionScopeId: amendmentDecisionId,
                }),
            );
        });
    });

    describe("failure", () => {
        it("returns a not-found failure without authorizing when the document does not exist", async () => {
            // Arrange
            findReferenceByIdMock.mockResolvedValue(null);
            const authorizeManagement = vi.fn();

            // Act
            const result = await getAmendmentDecisionDocumentArchive({
                amendmentDecisionDocumentId,
                authorizeManagement,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.notFound,
            );
            expect(authorizeManagement).not.toHaveBeenCalled();
        });

        it("returns a not-found failure without authorizing when the decision of the document does not exist", async () => {
            // Arrange
            findDecisionByIdMock.mockResolvedValue(null);
            const authorizeManagement = vi.fn();

            // Act
            const result = await getAmendmentDecisionDocumentArchive({
                amendmentDecisionDocumentId,
                authorizeManagement,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(authorizeManagement).not.toHaveBeenCalled();
            expect(buildDecisionDownloadArchiveMock).not.toHaveBeenCalled();
        });
    });
});
