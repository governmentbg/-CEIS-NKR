import { beforeEach, describe, expect, it, vi } from "vitest";

// The snapshot lookup is the builder's one read outside its input, so the
// document service is stubbed rather than reached.
vi.mock("@/building-blocks/document", () => ({
    documentService: { findNameAndScopeById: vi.fn() },
}));

import { documentService } from "@/building-blocks/document";
import {
    buildDecisionArchive,
    buildDecisionDownloadArchive,
} from "../../decision-download-archive";

const DECISION_FILE_NAME = "Решение за откриване — За подпис от концедента.pdf";
const DECISION_DOCUMENT_ID = "019ee082-2000-7000-a92b-02af505a2bb6";
const PUBLICATION_DOCUMENT_ID = "019ee082-3000-7000-a92b-03af505a2bb6";
const PUBLICATION_FILE_NAME = "Обявление за концесия.pdf";
const DECISION_SCOPE_ID = "019ee082-4000-7000-a92b-04af505a2bb6";
const findNameAndScopeByIdMock = vi.mocked(
    documentService.findNameAndScopeById,
);

describe("buildDecisionArchive", () => {
    describe("success", () => {
        it("names the archive after the decision document", () => {
            // Act
            const archive = buildDecisionArchive(
                DECISION_FILE_NAME,
                DECISION_DOCUMENT_ID,
                null,
            );

            // Assert
            expect(archive.fileName).toBe(
                "Решение за откриване — За подпис от концедента.zip",
            );
        });

        it("carries only the decision when the version has no publication snapshot", () => {
            // Act
            const archive = buildDecisionArchive(
                DECISION_FILE_NAME,
                DECISION_DOCUMENT_ID,
                null,
            );

            // Assert
            expect(archive.entries).toEqual([
                {
                    type: "file",
                    documentId: DECISION_DOCUMENT_ID,
                    relativePath: DECISION_FILE_NAME,
                },
            ]);
        });

        it("marks a rendered snapshot as a preview", () => {
            // Act
            const archive = buildDecisionArchive(
                DECISION_FILE_NAME,
                DECISION_DOCUMENT_ID,
                {
                    documentId: PUBLICATION_DOCUMENT_ID,
                    fileName: PUBLICATION_FILE_NAME,
                    isPreview: true,
                },
            );

            // Assert
            expect(archive.entries[1]).toEqual({
                type: "file",
                documentId: PUBLICATION_DOCUMENT_ID,
                relativePath: `Преглед - ${PUBLICATION_FILE_NAME}`,
            });
        });

        it("leaves a referenced published notice under its own name", () => {
            // Act
            const archive = buildDecisionArchive(
                DECISION_FILE_NAME,
                DECISION_DOCUMENT_ID,
                {
                    documentId: PUBLICATION_DOCUMENT_ID,
                    fileName: PUBLICATION_FILE_NAME,
                    isPreview: false,
                },
            );

            // Assert
            expect(archive.entries[1]).toEqual({
                type: "file",
                documentId: PUBLICATION_DOCUMENT_ID,
                relativePath: PUBLICATION_FILE_NAME,
            });
        });
    });
});

describe("buildDecisionDownloadArchive", () => {
    beforeEach(() => {
        findNameAndScopeByIdMock.mockReset();
    });

    describe("success", () => {
        it("marks a snapshot uploaded under the decision's scope as a preview", async () => {
            // Arrange
            findNameAndScopeByIdMock.mockResolvedValue({
                name: PUBLICATION_FILE_NAME,
                scopeId: DECISION_SCOPE_ID,
            });

            // Act
            const archive = await buildDecisionDownloadArchive({
                decisionFileName: DECISION_FILE_NAME,
                decisionDocumentId: DECISION_DOCUMENT_ID,
                publicationDocumentId: PUBLICATION_DOCUMENT_ID,
                decisionScopeId: DECISION_SCOPE_ID,
            });

            // Assert
            expect(archive.entries[1]).toEqual({
                type: "file",
                documentId: PUBLICATION_DOCUMENT_ID,
                relativePath: `Преглед - ${PUBLICATION_FILE_NAME}`,
            });
        });

        it("carries only the decision when the publication reference no longer resolves", async () => {
            // Arrange
            findNameAndScopeByIdMock.mockResolvedValue(null);

            // Act
            const archive = await buildDecisionDownloadArchive({
                decisionFileName: DECISION_FILE_NAME,
                decisionDocumentId: DECISION_DOCUMENT_ID,
                publicationDocumentId: PUBLICATION_DOCUMENT_ID,
                decisionScopeId: DECISION_SCOPE_ID,
            });

            // Assert
            expect(archive.entries).toEqual([
                {
                    type: "file",
                    documentId: DECISION_DOCUMENT_ID,
                    relativePath: DECISION_FILE_NAME,
                },
            ]);
        });

        it("does not look up a document when the version has no publication reference", async () => {
            // Act
            const archive = await buildDecisionDownloadArchive({
                decisionFileName: DECISION_FILE_NAME,
                decisionDocumentId: DECISION_DOCUMENT_ID,
                publicationDocumentId: null,
                decisionScopeId: DECISION_SCOPE_ID,
            });

            // Assert
            expect(findNameAndScopeByIdMock).not.toHaveBeenCalled();
            expect(archive.entries).toHaveLength(1);
        });
    });
});
