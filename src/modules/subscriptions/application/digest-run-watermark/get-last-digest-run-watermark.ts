import "server-only";

import { subscriptionDigestRunRepository } from "../../infrastructure/subscription-digest-run-repository";

export async function getLastDigestRunWatermark(): Promise<Date | null> {
    return subscriptionDigestRunRepository.findLastCompletedAt();
}
