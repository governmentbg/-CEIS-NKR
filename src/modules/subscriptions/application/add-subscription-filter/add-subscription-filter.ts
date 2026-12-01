import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import { toCanonicalFilterKey } from "../../domain/canonical-subscription-filter";
import { canonicalizeNewConcessionsFilter } from "../../domain/new-concessions-filter";
import { canonicalizeNewProceduresFilter } from "../../domain/new-procedures-filter";
import { SubscriptionFilterType } from "../../domain/subscription-filter-type";
import { hashCanonicalFilterKey } from "../../infrastructure/canonical-filter-key-hash";
import { emailSubscriptionRepository } from "../../infrastructure/email-subscription-repository";
import type { AddSubscriptionFilterValidatedInput } from "./add-subscription-filter.validation";

export async function addSubscriptionFilter(
    input: AddSubscriptionFilterValidatedInput,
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

    const canonicalFilter =
        input.type === SubscriptionFilterType.NewProcedures
            ? canonicalizeNewProceduresFilter(input.filters)
            : canonicalizeNewConcessionsFilter(input.filters);

    const addResult = emailSubscription.addFilter({
        type: input.type,
        filter: canonicalFilter,
        canonicalFilterKey: hashCanonicalFilterKey(
            toCanonicalFilterKey(canonicalFilter),
        ),
    });
    if (!addResult.isSuccess) {
        return addResult;
    }

    if (!addResult.value.wasAdded) {
        return duplicateFilterFailure();
    }

    return executeInTransactionForResult(async () => {
        await emailSubscriptionRepository.save(emailSubscription);
        return success();
    });
}

function duplicateFilterFailure(): Result {
    return failure({
        kind: failureKind.validation,
        messageKeyword: str.subscriptions.errors.duplicateFilter,
        issues: [
            {
                path: ["filters"],
                messageKeyword: str.subscriptions.errors.duplicateFilter,
            },
        ],
    });
}
