import "server-only";

import {
    type RecordDigestRunCompletedInput,
    subscriptionDigestRunRepository,
} from "../../infrastructure/subscription-digest-run-repository";

export async function recordDigestRunCompleted(
    input: RecordDigestRunCompletedInput,
): Promise<void> {
    await subscriptionDigestRunRepository.recordCompleted(input);
}
