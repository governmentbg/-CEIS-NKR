import "server-only";

import { documentService } from "@/building-blocks/document";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { logger } from "@/building-blocks/infrastructure/logging";
import { newsArticleRepository } from "../infrastructure/news-article-repository";
import { extractReferencedNewsArticleDocumentIds } from "./extract-referenced-news-article-document-ids";

// Deletes every document scoped to a news article that the article's
// current content no longer references (e.g. an image inserted, then
// removed, before saving) and that isn't the article's current thumbnail.
// Best-effort per document and for the lookup itself: this is incidental
// housekeeping, not the primary intent of a save, so a failure here must not
// fail an already-completed save or block cleanup of other orphaned
// documents.
export async function cleanupUnreferencedNewsArticleDocuments({
    newsArticleId,
    htmlContent,
    thumbnailImageId,
    olderThan,
}: {
    readonly newsArticleId: string;
    // Pass these only when the caller just persisted them in the same call
    // chain (e.g. right after its own create/update transaction commits),
    // so they're guaranteed to still be current. Omit them for
    // batched/backstop callers (e.g. the periodic sweep) where a value read
    // earlier in the batch could already be stale - those should let this
    // function fetch a fresh read instead. Either way these are only a
    // pre-filter: the per-document delete below re-verifies against the
    // latest persisted content before actually deleting anything.
    readonly htmlContent?: string;
    readonly thumbnailImageId?: string | null;
    readonly olderThan?: Date;
}): Promise<void> {
    let keepDocumentIds: Set<string>;
    let existingDocumentIds: string[];

    try {
        let currentHtmlContent: string;
        let currentThumbnailImageId: string | null;

        if (htmlContent !== undefined && thumbnailImageId !== undefined) {
            currentHtmlContent = htmlContent;
            currentThumbnailImageId = thumbnailImageId;
        } else {
            const newsArticle =
                await newsArticleRepository.findById(newsArticleId);
            if (!newsArticle) {
                return;
            }
            currentHtmlContent = newsArticle.htmlContent;
            currentThumbnailImageId = newsArticle.thumbnailImageId;
        }

        keepDocumentIds = new Set(
            extractReferencedNewsArticleDocumentIds(currentHtmlContent),
        );
        if (currentThumbnailImageId) {
            keepDocumentIds.add(currentThumbnailImageId);
        }
        existingDocumentIds = await documentService.findIdsByScopeId(
            newsArticleId,
            olderThan,
        );
    } catch (error) {
        logger.error(error, "news.article.cleanup-lookup-failed", {
            newsArticleId,
        });
        return;
    }

    for (const documentId of existingDocumentIds) {
        if (keepDocumentIds.has(documentId)) {
            continue;
        }

        await deleteIfStillUnreferenced({ newsArticleId, documentId });
    }
}

// Locks the article row for a short, DB-only transaction that re-checks its
// current content/thumbnail and deletes the document record in one atomic
// step, so a concurrent save cannot commit a new reference to this document
// in the gap between the initial pass above and this deletion.
// documentService deletes the record and (via its own domain event)
// the blob; the blob delete happens independently of this transaction, so
// it never holds a lock open across the blob storage call.
async function deleteIfStillUnreferenced({
    newsArticleId,
    documentId,
}: {
    readonly newsArticleId: string;
    readonly documentId: string;
}): Promise<void> {
    try {
        await executeInTransaction(async () => {
            const content =
                await newsArticleRepository.lockContentById(newsArticleId);

            if (content === null) {
                return;
            }

            const stillUnreferenced =
                content.thumbnailImageId !== documentId &&
                !extractReferencedNewsArticleDocumentIds(
                    content.htmlContent,
                ).includes(documentId);

            if (!stillUnreferenced) {
                return;
            }

            await documentService.deleteById(documentId);
        });
    } catch (error) {
        logger.error(
            error,
            "news.article.cleanup-unreferenced-document-failed",
            { documentId, newsArticleId },
        );
    }
}
