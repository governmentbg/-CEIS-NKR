import { type QueueName, queues } from "./queues";

export type QueueConfiguration = {
    readonly retryLimit: number;
    readonly expireInSeconds: number;
    readonly retentionSeconds: number;
    readonly deleteAfterSeconds: number;
    // Seconds before the first retry; doubled per attempt when retryBackoff is
    // set. Only meaningful on a queue that retries at all.
    readonly retryDelay?: number;
    readonly retryBackoff?: boolean;
};

export const queueConfigurations = {
    [queues.domainEvents]: {
        retryLimit: 0,
        expireInSeconds: 900,
        retentionSeconds: 1_209_600,
        deleteAfterSeconds: 0,
    },
    // Rendering a published notice depends on an external service (TED renders
    // its own eForms notices), so a failed job is retried with backoff: the
    // failure that matters here is transient. Exhausting the retries leaves the
    // form without a stored document until the sweep or an export request
    // produces one.
    [queues.publicationFormDocument]: {
        retryLimit: 3,
        retryDelay: 60,
        retryBackoff: true,
        expireInSeconds: 900,
        retentionSeconds: 1_209_600,
        deleteAfterSeconds: 0,
    },
    // Retried like the publication form document queue it accompanies: the
    // below-threshold correction notice is produced beside that notice document
    // and its failures are the same transient kind.
    [queues.procedureCorrigendumNoticeDocument]: {
        retryLimit: 3,
        retryDelay: 60,
        retryBackoff: true,
        expireInSeconds: 900,
        retentionSeconds: 1_209_600,
        deleteAfterSeconds: 0,
    },
    // Cron-scheduled sweep; a failed run is not retried because the next
    // scheduled run repeats the whole idempotent check anyway.
    [queues.publicationFormDocumentSweep]: {
        retryLimit: 0,
        expireInSeconds: 900,
        retentionSeconds: 1_209_600,
        deleteAfterSeconds: 0,
    },
    // Cron-scheduled sweep; a failed run is not retried because the next
    // scheduled run repeats the whole idempotent check anyway.
    [queues.publicationFormPublicationCheck]: {
        retryLimit: 0,
        expireInSeconds: 900,
        retentionSeconds: 1_209_600,
        deleteAfterSeconds: 0,
    },
    // Cron-scheduled sweep; a failed run is not retried because the next
    // scheduled run repeats the whole idempotent check anyway.
    [queues.concessionHardDelete]: {
        retryLimit: 0,
        expireInSeconds: 900,
        retentionSeconds: 1_209_600,
        deleteAfterSeconds: 0,
    },
    // Cron-scheduled sweep; a failed run is not retried because the next
    // scheduled run repeats the whole idempotent check anyway.
    [queues.procedureHardDelete]: {
        retryLimit: 0,
        expireInSeconds: 900,
        retentionSeconds: 1_209_600,
        deleteAfterSeconds: 0,
    },
    // Cron-scheduled sweep; a failed run is not retried because the next
    // scheduled run repeats the whole idempotent check anyway.
    [queues.pageDocumentCleanup]: {
        retryLimit: 0,
        expireInSeconds: 900,
        retentionSeconds: 1_209_600,
        deleteAfterSeconds: 0,
    },
    // Cron-scheduled sweep; a failed run is not retried because the next
    // scheduled run repeats the whole idempotent check anyway.
    [queues.newsArticleDocumentCleanup]: {
        retryLimit: 0,
        expireInSeconds: 900,
        retentionSeconds: 1_209_600,
        deleteAfterSeconds: 0,
    },
    // Cron-scheduled sweep; a failed run is not retried because the files it
    // did not stamp are still due, so the next scheduled run picks them up.
    [queues.procedureBatchClosingReminder]: {
        retryLimit: 0,
        expireInSeconds: 900,
        retentionSeconds: 1_209_600,
        deleteAfterSeconds: 0,
    },
    // Retried with backoff, unlike the subscription digest e-mail: the file is
    // stamped as reminded when the job is queued, so a send that fails before
    // the relay accepts it would otherwise skip the concedent for four weeks.
    // A retry after an unobserved acceptance resends one reminder, which costs
    // less than a missed one.
    [queues.procedureBatchClosingReminderEmail]: {
        retryLimit: 3,
        retryDelay: 60,
        retryBackoff: true,
        expireInSeconds: 900,
        retentionSeconds: 1_209_600,
        deleteAfterSeconds: 0,
    },
    // Cron-scheduled sweep; a failed run is not retried because the watermark
    // only advances on success, so the next scheduled run repeats the same
    // window instead of skipping it.
    [queues.subscriptionDigest]: {
        retryLimit: 0,
        expireInSeconds: 900,
        retentionSeconds: 1_209_600,
        deleteAfterSeconds: 0,
    },
    // Not retried: a retry that lands after the relay already accepted the
    // message (but before the client observed that) would resend the same
    // digest. A failed job surfaces as a span error and stays in the queue
    // for an operator to inspect and manually replay from
    // pg-boss-dashboard, rather than something silently lost.
    [queues.subscriptionDigestEmail]: {
        retryLimit: 0,
        expireInSeconds: 900,
        retentionSeconds: 1_209_600,
        deleteAfterSeconds: 0,
    },
    // A tick only proves a worker was consuming at that minute, so it is never
    // retried. Ticks pile up while no worker runs; the one-hour retention bounds
    // them, and the health check needs nothing older.
    [queues.workerHeartbeat]: {
        retryLimit: 0,
        expireInSeconds: 60,
        retentionSeconds: 3_600,
        deleteAfterSeconds: 3_600,
    },
} as const satisfies Record<QueueName, QueueConfiguration>;
