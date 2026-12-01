// Once any version has a PDF it may already have been handed to a concedent, so
// the control is kept as a record.
export function canDeletePreliminaryControl(
    documents: ReadonlyArray<{ readonly documentId: string | null }>,
): boolean {
    return documents.every((document) => document.documentId === null);
}
