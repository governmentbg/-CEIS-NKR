import "server-only";

import { documentService } from "@/building-blocks/document";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import {
    environmentVariableNames,
    getPositiveIntegerEnvironmentValue,
} from "@/building-blocks/infrastructure/environment";
import { logger } from "@/building-blocks/infrastructure/logging";
import { newsArticleRepository } from "../infrastructure/news-article-repository";
import { cleanupUnreferencedNewsArticleDocuments } from "./cleanup-unreferenced-news-article-documents";

const defaultGraceHours = 24;

export type SweepNewsArticleDocumentsSummary = {
    readonly deletedDraftCount: number;
    readonly sweptPublishedArticleCount: number;
};

// One tick handles both orphan cases: abandoned drafts (a NewsArticle row
// created when "Create Article" opened, never saved for real because the
// user never submitted) past the grace period are deleted along with every
// document scoped to them; every already-published article is re-checked
// against its current content and thumbnail as a backstop, in case the
// immediate on-save cleanup was ever skipped or failed.
export async function sweepNewsArticleDocuments(): Promise<SweepNewsArticleDocumentsSummary> {
    const graceHours =
        getPositiveIntegerEnvironmentValue(
            environmentVariableNames.newsArticleDocumentCleanupGraceHours,
        ) ?? defaultGraceHours;
    const cutoff = new Date(Date.now() - graceHours * 60 * 60 * 1000);

    const abandonedDrafts =
        await newsArticleRepository.findDraftsOlderThan(cutoff);

    let deletedDraftCount = 0;

    for (const draft of abandonedDrafts) {
        let documentIds: string[];

        try {
            documentIds = await documentService.findIdsByScopeId(draft.id);
        } catch (error) {
            logger.error(error, "news.article.cleanup-draft-lookup-failed", {
                newsArticleId: draft.id,
            });
            continue;
        }

        let deleted: boolean;

        try {
            // Deletes the draft row only if it is still a draft at this
            // exact moment, so an article saved for real between the query
            // above and here survives with its documents intact. Its
            // documents are deleted in the same transaction, so a failure
            // partway through rolls back the draft deletion too, leaving
            // the draft (and its document scope) intact for the next sweep
            // to retry rather than orphaning documents nothing references
            // anymore.
            deleted = await executeInTransaction(async () => {
                const stillDraft =
                    await newsArticleRepository.deleteIfStillDraft(draft.id);
                if (!stillDraft) {
                    return false;
                }

                for (const documentId of documentIds) {
                    await documentService.deleteById(documentId);
                }

                return true;
            });
        } catch (error) {
            logger.error(error, "news.article.cleanup-draft-delete-failed", {
                newsArticleId: draft.id,
            });
            continue;
        }

        if (deleted) {
            deletedDraftCount++;
        }
    }

    const publishedArticles = await newsArticleRepository.findAllPublished();

    for (const article of publishedArticles) {
        await cleanupUnreferencedNewsArticleDocuments({
            newsArticleId: article.id,
            olderThan: cutoff,
        });
    }

    return {
        deletedDraftCount,
        sweptPublishedArticleCount: publishedArticles.length,
    };
}
