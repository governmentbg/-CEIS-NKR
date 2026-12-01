import "server-only";

import { documentService } from "@/building-blocks/document";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { logger } from "@/building-blocks/infrastructure/logging";
import { contentPageRepository } from "../infrastructure/content-page-repository";
import { extractReferencedDocumentIds } from "./extract-referenced-document-ids";

// Deletes every document scoped to a page that the page's current content no
// longer references (e.g. an image inserted, then removed, before saving).
// Best-effort per document and for the lookup itself: this is incidental
// housekeeping, not the primary intent of a page save, so a failure here must
// not fail an already-completed save or block cleanup of other orphaned
// documents.
export async function cleanupUnreferencedPageDocuments({
    pageId,
    htmlContent,
    olderThan,
}: {
    readonly pageId: string;
    // Pass this only when the caller just persisted it in the same call
    // chain (e.g. right after its own create/update transaction commits), so
    // it's guaranteed to still be current. Omit it for batched/backstop
    // callers (e.g. the periodic sweep) where a value read earlier in the
    // batch could already be stale - those should let this function fetch a
    // fresh read instead. Either way this value is only a pre-filter: the
    // per-document delete below re-verifies against the latest persisted
    // content before actually deleting anything.
    readonly htmlContent?: string;
    readonly olderThan?: Date;
}): Promise<void> {
    let keepDocumentIds: Set<string>;
    let existingDocumentIds: string[];

    try {
        const currentHtmlContent =
            htmlContent ??
            (await contentPageRepository.findById(pageId))?.htmlContent;

        if (currentHtmlContent === undefined) {
            return;
        }

        keepDocumentIds = new Set(
            extractReferencedDocumentIds(currentHtmlContent),
        );
        existingDocumentIds = await documentService.findIdsByScopeId(
            pageId,
            olderThan,
        );
    } catch (error) {
        logger.error(error, "public-content.page.cleanup-lookup-failed", {
            pageId,
        });
        return;
    }

    for (const documentId of existingDocumentIds) {
        if (keepDocumentIds.has(documentId)) {
            continue;
        }

        await deleteIfStillUnreferenced({ pageId, documentId });
    }
}

// Locks the page row for a short, DB-only transaction that re-checks the
// page's current content and deletes the document record in one atomic step,
// so a concurrent save cannot commit a new reference to this document in the
// gap between the initial pass above and this deletion. documentService
// deletes the record and (via its own domain event) the blob; the blob delete
// happens independently of this transaction, so it never holds a lock open
// across the blob storage call.
async function deleteIfStillUnreferenced({
    pageId,
    documentId,
}: {
    readonly pageId: string;
    readonly documentId: string;
}): Promise<void> {
    try {
        await executeInTransaction(async () => {
            const htmlContent =
                await contentPageRepository.lockHtmlContentById(pageId);

            if (htmlContent === null) {
                return;
            }

            const stillUnreferenced =
                !extractReferencedDocumentIds(htmlContent).includes(documentId);

            if (!stillUnreferenced) {
                return;
            }

            await documentService.deleteById(documentId);
        });
    } catch (error) {
        logger.error(
            error,
            "public-content.page.cleanup-unreferenced-document-failed",
            { documentId, pageId },
        );
    }
}
