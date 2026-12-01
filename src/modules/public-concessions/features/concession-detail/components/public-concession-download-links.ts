// The public download endpoints. A href carries the concession document or the
// notice it belongs to — never a raw document id, so the mapping to the stored
// file stays server side.

export function buildConcessionDocumentDownloadHref(
    concessionDocumentId: string,
    concessionDocumentEntryId: string,
): string {
    return `/concessions/documents/${concessionDocumentId}/${concessionDocumentEntryId}`;
}

export function buildConcessionPublicationDocumentDownloadHref(
    concessionPublicationId: string,
): string {
    return `/concessions/publications/${concessionPublicationId}`;
}

export function buildConcessionExecutionInfoDocumentDownloadHref(
    executionInfoId: string,
): string {
    return `/concessions/execution-info/${executionInfoId}`;
}

export function buildConcessionTerminationInfoDocumentDownloadHref(
    terminationInfoId: string,
): string {
    return `/concessions/termination-info/${terminationInfoId}`;
}
