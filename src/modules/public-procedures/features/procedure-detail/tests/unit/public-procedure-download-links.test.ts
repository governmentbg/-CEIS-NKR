import { describe, expect, it } from "vitest";
import {
    buildBatchClosingDocumentDownloadHref,
    buildComplaintDocumentDownloadHref,
    buildProcedureDocumentDownloadHref,
    buildPublicationDocumentDownloadHref,
    buildSignedDecisionDownloadHref,
} from "../../components/public-procedure-download-links";
import {
    PublicProcedurePublicationDocumentVariant,
    PublicSignedDecisionKind,
} from "../../domain/public-procedure-detail-query";

const procedureDocumentId = "019ee082-1de6-7000-a92b-01af505a2bc1";
const procedureDocumentEntryId = "019ee082-1de6-7000-a92b-01af505a2bc2";
const decisionId = "019ee082-1de6-7000-a92b-01af505a2bc3";
const procedureComplaintId = "019ee082-1de6-7000-a92b-01af505a2bc4";
const procedurePublicationId = "019ee082-1de6-7000-a92b-01af505a2bc5";
const procedureBatchId = "019ee082-1de6-7000-a92b-01af505a2bc6";

describe("public download links", () => {
    describe("success", () => {
        it("links a procedure document entry through its public document route", () => {
            // Act
            const href = buildProcedureDocumentDownloadHref(
                procedureDocumentId,
                procedureDocumentEntryId,
            );

            // Assert
            expect(href).toBe(
                `/procedures/documents/${procedureDocumentId}/${procedureDocumentEntryId}`,
            );
        });

        it("links a signed decision by its kind and id", () => {
            // Act
            const href = buildSignedDecisionDownloadHref(
                PublicSignedDecisionKind.Termination,
                decisionId,
            );

            // Assert
            expect(href).toBe(
                `/procedures/decisions/${PublicSignedDecisionKind.Termination}/${decisionId}`,
            );
        });

        it("links a complaint document through its complaint route", () => {
            // Act
            const href =
                buildComplaintDocumentDownloadHref(procedureComplaintId);

            // Assert
            expect(href).toBe(`/procedures/complaints/${procedureComplaintId}`);
        });

        it("links a publication document through its publication route", () => {
            // Act
            const href = buildPublicationDocumentDownloadHref(
                procedurePublicationId,
                PublicProcedurePublicationDocumentVariant.Notice,
            );

            // Assert
            expect(href).toBe(
                `/procedures/publications/${procedurePublicationId}`,
            );
        });

        it("links the consolidated version of a corrigendum by its variant", () => {
            // Act
            const href = buildPublicationDocumentDownloadHref(
                procedurePublicationId,
                PublicProcedurePublicationDocumentVariant.Consolidated,
            );

            // Assert
            expect(href).toBe(
                `/procedures/publications/${procedurePublicationId}?variant=consolidated`,
            );
        });

        it("links a batch closing document through its batch route", () => {
            // Act
            const href =
                buildBatchClosingDocumentDownloadHref(procedureBatchId);

            // Assert
            expect(href).toBe(`/procedures/batches/${procedureBatchId}`);
        });
    });
});
