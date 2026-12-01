// Parses the document IDs referenced by a NewsArticle's saved HTML content,
// so cleanup can tell "still used" documents apart from orphaned ones. Safe
// as a regex (rather than a full HTML parser) because this only ever runs
// against our own sanitizer's/editor's output shape, never arbitrary
// third-party HTML.
const documentIdPattern =
    /(?:src="\/news\/documents\/|data-document-id=")([0-9a-fA-F-]{36})"/g;

export function extractReferencedNewsArticleDocumentIds(
    htmlContent: string,
): readonly string[] {
    const ids = new Set<string>();

    for (const match of htmlContent.matchAll(documentIdPattern)) {
        const id = match[1];
        if (id) {
            ids.add(id);
        }
    }

    return [...ids];
}
