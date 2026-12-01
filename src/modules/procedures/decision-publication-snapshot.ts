import "server-only";

import { documentService } from "@/building-blocks/document";
import { type Result, success } from "@/building-blocks/domain/result";
import type { PublicationFormSnapshot } from "@/building-blocks/publication-forms-shared";

export interface StoredDecisionPublicationSnapshot {
    readonly publicationDocumentId: string;
    // The document ids this call uploaded, and therefore the only ones it may
    // delete when persistence fails. A snapshot that references an already
    // published notice must survive the compensation that follows a failed
    // generation — deleting it would destroy the register's own document.
    readonly createdDocumentIds: readonly string[];
}

// Turns a resolved snapshot into something a decision document can point at. A
// published notice is referenced where it already lives; anything rendered for
// this version is uploaded and owned by it. A missing publication never reaches
// here: callers refuse to generate a version without one.
export async function storeDecisionPublicationSnapshot(
    snapshot: PublicationFormSnapshot,
    scopeId: string,
): Promise<Result<StoredDecisionPublicationSnapshot>> {
    if (snapshot.kind === "stored") {
        return success({
            publicationDocumentId: snapshot.documentId,
            createdDocumentIds: [],
        });
    }

    const documentResult = await documentService.createGeneratedDocument({
        body: snapshot.content,
        name: snapshot.fileName,
        contentType: "application/pdf",
        scopeId,
    });

    if (!documentResult.isSuccess) {
        return documentResult;
    }

    return success({
        publicationDocumentId: documentResult.value.documentId,
        createdDocumentIds: [documentResult.value.documentId],
    });
}

// The other half of the `createdDocumentIds` contract above: only the documents
// a generation uploaded are removed when it fails to persist. A snapshot that
// references an already published notice is left untouched — it belongs to the
// publication, and deleting it would destroy the document the register answers
// with.
export async function compensateFailedDocumentPersistence(
    documentIds: readonly string[],
): Promise<void> {
    // Best-effort cleanup that waits for every deletion: `allSettled` keeps a
    // single failed removal from both leaving the remaining ones in flight past
    // the caller's return and masking the original persistence failure.
    await Promise.allSettled(
        documentIds.map((documentId) => documentService.deleteById(documentId)),
    );
}
