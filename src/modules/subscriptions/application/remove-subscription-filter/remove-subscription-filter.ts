import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import { emailSubscriptionRepository } from "../../infrastructure/email-subscription-repository";

export interface RemoveSubscriptionFilterInput {
    readonly emailSubscriptionId: string;
    readonly filterId: string;
}

export async function removeSubscriptionFilter(
    input: RemoveSubscriptionFilterInput,
): Promise<Result> {
    const emailSubscription = await emailSubscriptionRepository.findById(
        input.emailSubscriptionId,
    );
    if (!emailSubscription) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.subscriptions.errors.notFound,
        });
    }

    emailSubscription.removeFilter(input.filterId);

    return executeInTransactionForResult(async () => {
        await emailSubscriptionRepository.save(emailSubscription);
        return success();
    });
}
