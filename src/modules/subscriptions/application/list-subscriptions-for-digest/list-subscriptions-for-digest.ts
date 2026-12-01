import "server-only";

import { emailSubscriptionReadOnlyRepository } from "../../infrastructure/email-subscription-read-only-repository";
import type { SubscriberDigestRow } from "../../infrastructure/models/subscription-read-models";

// subscriptionIds scopes the digest sweep for parallel integration tests; it
// must stay unset in production.
export async function listSubscriptionsForDigest(
    subscriptionIds?: readonly string[],
): Promise<readonly SubscriberDigestRow[]> {
    return emailSubscriptionReadOnlyRepository.listForDigest(subscriptionIds);
}
