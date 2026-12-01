import "server-only";

import type { CultureType } from "@/building-blocks/domain/culture-type";
import { type Result, success } from "@/building-blocks/domain/result";
import {
    executeInTransactionForResult,
    isUniqueConstraintViolation,
} from "@/building-blocks/infrastructure/database";
import { EmailSubscription } from "../../domain/email-subscription";
import type { SubscriptionFilterType } from "../../domain/subscription-filter-type";
import { emailSubscriptionRepository } from "../../infrastructure/email-subscription-repository";

export interface SubscribeEmailToFilterInput {
    readonly email: string;
    readonly locale: CultureType;
    readonly type: SubscriptionFilterType;
    readonly filter: unknown;
    readonly canonicalFilterKey: string;
}

// Runs after the subscription is saved, inside the same transaction and the
// same unique-constraint retry as the subscribe write, so a caller that must
// also remove state made obsolete by the subscription (e.g. the confirmation
// it was created from) does so atomically with it instead of in a second,
// separately-failable transaction.
export async function subscribeEmailToFilter(
    input: SubscribeEmailToFilterInput,
    afterSave?: () => Promise<void>,
): Promise<Result> {
    try {
        return await attemptSubscribeEmailToFilter(input, afterSave);
    } catch (error) {
        // Two concurrent first-time subscribes for the same address race on
        // the email unique constraint; a retry finds the row the other
        // request just created and continues as an update instead of erroring.
        if (!isUniqueConstraintViolation(error)) {
            throw error;
        }

        return attemptSubscribeEmailToFilter(input, afterSave);
    }
}

async function attemptSubscribeEmailToFilter(
    input: SubscribeEmailToFilterInput,
    afterSave?: () => Promise<void>,
): Promise<Result> {
    const email = input.email.trim().toLowerCase();
    let emailSubscription =
        await emailSubscriptionRepository.findByEmail(email);

    return executeInTransactionForResult(async () => {
        if (!emailSubscription) {
            const createResult = EmailSubscription.create({
                email,
                locale: input.locale,
            });
            if (!createResult.isSuccess) {
                return createResult;
            }

            emailSubscription = createResult.value;
        } else {
            emailSubscription.updateLocale(input.locale);
        }

        const addFilterResult = emailSubscription.addFilter({
            type: input.type,
            filter: input.filter,
            canonicalFilterKey: input.canonicalFilterKey,
        });
        if (!addFilterResult.isSuccess) {
            return addFilterResult;
        }

        await emailSubscriptionRepository.save(emailSubscription);
        await afterSave?.();

        return success();
    });
}
