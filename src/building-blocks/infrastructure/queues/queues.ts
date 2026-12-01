export const queues = {
    domainEvents: "domain-events",
    concessionHardDelete: "concession-hard-delete",
    newsArticleDocumentCleanup: "news-article-document-cleanup",
    pageDocumentCleanup: "page-document-cleanup",
    procedureBatchClosingReminder: "procedure-batch-closing-reminder",
    procedureBatchClosingReminderEmail:
        "procedure-batch-closing-reminder-email",
    procedureCorrigendumNoticeDocument: "procedure-corrigendum-notice-document",
    procedureHardDelete: "procedure-hard-delete",
    publicationFormDocument: "publication-form-document",
    publicationFormDocumentSweep: "publication-form-document-sweep",
    publicationFormPublicationCheck: "publication-form-publication-check",
    subscriptionDigest: "subscription-digest",
    subscriptionDigestEmail: "subscription-digest-email",
    workerHeartbeat: "worker-heartbeat",
} as const;

export type QueueName = (typeof queues)[keyof typeof queues];
