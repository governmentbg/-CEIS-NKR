import { describe, expect, it } from "vitest";

import {
    buildConcessionDocumentDownloadHref,
    buildConcessionExecutionInfoDocumentDownloadHref,
    buildConcessionPublicationDocumentDownloadHref,
} from "../../components/public-concession-download-links";

const concessionDocumentId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const concessionDocumentEntryId = "019ee082-1de6-7000-a92b-01af505a2bb7";
const concessionPublicationId = "019ee082-1de6-7000-a92b-01af505a2bb8";
const executionInfoId = "019ee082-1de6-7000-a92b-01af505a2bb9";

describe("public concession download links", () => {
    describe("success", () => {
        it("builds the href of a concession document entry from its document and entry ids", () => {
            // Arrange
            const documentId = concessionDocumentId;
            const entryId = concessionDocumentEntryId;

            // Act
            const href = buildConcessionDocumentDownloadHref(
                documentId,
                entryId,
            );

            // Assert
            expect(href).toBe(
                `/concessions/documents/${documentId}/${entryId}`,
            );
        });

        it("builds the href of a publication document from its publication id", () => {
            // Arrange
            const publicationId = concessionPublicationId;

            // Act
            const href =
                buildConcessionPublicationDocumentDownloadHref(publicationId);

            // Assert
            expect(href).toBe(`/concessions/publications/${publicationId}`);
        });

        it("builds the href of an execution information document from its execution info id", () => {
            // Arrange
            const id = executionInfoId;

            // Act
            const href = buildConcessionExecutionInfoDocumentDownloadHref(id);

            // Assert
            expect(href).toBe(`/concessions/execution-info/${id}`);
        });
    });
});
