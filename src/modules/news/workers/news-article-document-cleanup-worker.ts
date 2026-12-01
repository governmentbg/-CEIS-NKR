import "server-only";

import { environmentVariableNames } from "@/building-blocks/infrastructure/environment";
import { logger } from "@/building-blocks/infrastructure/logging";
import {
    type QueueClient,
    queues,
    startScheduledQueueWorker,
} from "@/building-blocks/infrastructure/queues";
import { applicationSpanNames } from "@/building-blocks/infrastructure/telemetry";
import { sweepNewsArticleDocuments } from "../application/sweep-news-article-documents";

// Default cadence: once daily at 03:15 UTC, a low-traffic window, offset
// from the page-document cleanup worker's 03:00 run. Override per
// environment with NEWS_ARTICLE_DOCUMENT_CLEANUP_CRON.
const defaultCronExpression = "15 3 * * *";

export type StartNewsArticleDocumentCleanupWorkerInput = {
    readonly queueClient?: QueueClient;
    readonly pollingIntervalSeconds?: number;
};

// Each tick sweeps abandoned NewsArticle drafts and re-checks every
// published article's documents against its current content and
// thumbnail; the sweep is idempotent, so overlapping or missed ticks are
// harmless.
export function startNewsArticleDocumentCleanupWorker({
    queueClient,
    pollingIntervalSeconds,
}: StartNewsArticleDocumentCleanupWorkerInput = {}): Promise<string> {
    return startScheduledQueueWorker({
        queueName: queues.newsArticleDocumentCleanup,
        cronEnvironmentVariableName:
            environmentVariableNames.newsArticleDocumentCleanupCron,
        defaultCronExpression,
        spanName:
            applicationSpanNames.newsArticleDocumentCleanupWorkerJobExecute,
        queueClient,
        pollingIntervalSeconds,
        async handleTick(): Promise<void> {
            const summary = await sweepNewsArticleDocuments();

            logger.info("news.article-document-cleanup.completed", {
                ...summary,
            });
        },
    });
}
