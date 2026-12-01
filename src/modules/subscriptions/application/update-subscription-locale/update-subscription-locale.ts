import "server-only";

import { str } from "@/building-blocks/application/localization";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import { emailSubscriptionRepository } from "../../infrastructure/email-subscription-repository";

export interface UpdateSubscriptionLocaleInput {
    readonly emailSubscriptionId: string;
    readonly locale: CultureType;
}

export async function updateSubscriptionLocale(
    input: UpdateSubscriptionLocaleInput,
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

    emailSubscription.updateLocale(input.locale);

    return executeInTransactionForResult(async () => {
        await emailSubscriptionRepository.save(emailSubscription);
        return success();
    });
}
