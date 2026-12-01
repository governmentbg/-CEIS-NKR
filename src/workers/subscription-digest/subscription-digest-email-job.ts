import "server-only";

import {
    getQueueClient,
    queues,
} from "@/building-blocks/infrastructure/queues";
import type { CreateSubscriptionDigestEmailInput } from "./subscription-digest-email-builder";

export interface SubscriptionDigestEmailJob
    extends CreateSubscriptionDigestEmailInput {
    // Correlates a queued email back to the run that matched it; without
    // this, a job inspected in pg-boss-dashboard (or a future replay) has no
    // link back to its originating SubscriptionDigestRun row.
    readonly digestRunId: string;
    // Subscriptions are aggregated per emailSubscriptionId, not per address,
    // so the same inbox can own two separate jobs with an identical `to`;
    // this is what tells them apart in the worker's logs.
    readonly emailSubscriptionId: string;
}

// Must be called inside the transaction that also advances the digest
// watermark: the queue client joins the caller's transaction, so these jobs
// exist only if that transaction commits, keeping "jobs enqueued" and
// "watermark advanced" a single atomic fact and ruling out a duplicate send
// from a crash in between.
export async function enqueueSubscriptionDigestEmails(
    jobs: readonly SubscriptionDigestEmailJob[],
): Promise<void> {
    await getQueueClient().sendMany(queues.subscriptionDigestEmail, jobs);
}
