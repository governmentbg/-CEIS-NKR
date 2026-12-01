import "server-only";

import type { CultureType } from "@/building-blocks/domain/culture-type";
import type { Result } from "@/building-blocks/domain/result";
import { toCanonicalFilterKey } from "../../domain/canonical-subscription-filter";
import {
    canonicalizeNewConcessionsFilter,
    type NewConcessionsFilterInput,
} from "../../domain/new-concessions-filter";
import { SubscriptionFilterType } from "../../domain/subscription-filter-type";
import { hashCanonicalFilterKey } from "../../infrastructure/canonical-filter-key-hash";
import {
    type RequestSubscriptionConfirmationResult,
    requestSubscriptionConfirmation,
} from "../request-subscription-confirmation/request-subscription-confirmation";

export interface SubscribeToNewConcessionsInput {
    readonly email: string;
    readonly locale: CultureType;
    readonly filters: NewConcessionsFilterInput;
    readonly ipAddress: string | null;
}

export async function subscribeToNewConcessions(
    input: SubscribeToNewConcessionsInput,
): Promise<Result<RequestSubscriptionConfirmationResult>> {
    const email = input.email.trim().toLowerCase();
    const canonicalFilter = canonicalizeNewConcessionsFilter(input.filters);

    return requestSubscriptionConfirmation({
        email,
        locale: input.locale,
        type: SubscriptionFilterType.NewConcessions,
        filter: canonicalFilter,
        canonicalFilterKey: hashCanonicalFilterKey(
            toCanonicalFilterKey(canonicalFilter),
        ),
        ipAddress: input.ipAddress,
    });
}
