import {
    PublicProcedurePublicationDocumentVariant,
    type PublicSignedDecisionKind,
} from "../domain/public-procedure-detail-query";

// The public download endpoints. A href carries the procedure document or the
// decision it belongs to — never a raw document id, so the mapping to stored
// file stays server side.

export function buildProcedureDocumentDownloadHref(
    procedureDocumentId: string,
    procedureDocumentEntryId: string,
): string {
    return `/procedures/documents/${procedureDocumentId}/${procedureDocumentEntryId}`;
}

export function buildSignedDecisionDownloadHref(
    kind: PublicSignedDecisionKind,
    decisionId: string,
): string {
    return `/procedures/decisions/${kind}/${decisionId}`;
}

export function buildComplaintDocumentDownloadHref(
    procedureComplaintId: string,
): string {
    return `/procedures/complaints/${procedureComplaintId}`;
}

export function buildComplaintDecisionDownloadHref(decisionId: string): string {
    return `/procedures/complaint-decisions/${decisionId}`;
}

export function buildPublicationDocumentDownloadHref(
    procedurePublicationId: string,
    variant: PublicProcedurePublicationDocumentVariant,
): string {
    const href = `/procedures/publications/${procedurePublicationId}`;

    return variant === PublicProcedurePublicationDocumentVariant.Notice
        ? href
        : `${href}?variant=${variant}`;
}

export function buildBatchClosingDocumentDownloadHref(
    procedureBatchId: string,
): string {
    return `/procedures/batches/${procedureBatchId}`;
}
