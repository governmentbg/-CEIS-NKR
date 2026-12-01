export const applicationSpanNames = {
    databaseTransaction: "database.transaction",
    domainEventWorkerJobExecute: "worker.domain-events.job.execute",
    concessionHardDeleteWorkerJobExecute:
        "worker.concession-hard-delete.job.execute",
    procedureHardDeleteWorkerJobExecute:
        "worker.procedure-hard-delete.job.execute",
    newsArticleDocumentCleanupWorkerJobExecute:
        "worker.news-article-document-cleanup.job.execute",
    pageDocumentCleanupWorkerJobExecute:
        "worker.page-document-cleanup.job.execute",
    procedureBatchClosingReminderEmailWorkerJobExecute:
        "worker.procedure-batch-closing-reminder-email.job.execute",
    procedureBatchClosingReminderWorkerJobExecute:
        "worker.procedure-batch-closing-reminder.job.execute",
    procedureCorrigendumNoticeDocumentWorkerJobExecute:
        "worker.procedure-corrigendum-notice-document.job.execute",
    publicationCheckWorkerJobExecute: "worker.publication-check.job.execute",
    publicationFormDocumentSweepWorkerJobExecute:
        "worker.publication-form-document-sweep.job.execute",
    publicationFormDocumentWorkerJobExecute:
        "worker.publication-form-document.job.execute",
    subscriptionDigestEmailWorkerJobExecute:
        "worker.subscription-digest-email.job.execute",
    subscriptionDigestWorkerJobExecute:
        "worker.subscription-digest.job.execute",
} as const;

export type ApplicationSpanName =
    (typeof applicationSpanNames)[keyof typeof applicationSpanNames];

export function toApplicationSpanName(
    appName: string,
    spanName: ApplicationSpanName,
): string {
    const prefix = `${appName}.`;

    if (spanName.startsWith(prefix)) {
        return spanName;
    }

    return `${prefix}${spanName}`;
}
