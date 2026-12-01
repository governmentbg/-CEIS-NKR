import "server-only";

import type { CultureType } from "@/building-blocks/domain/culture-type";
import type { Result } from "@/building-blocks/domain/result";
import { toCanonicalFilterKey } from "../../domain/canonical-subscription-filter";
import {
    canonicalizeNewProceduresFilter,
    type NewProceduresFilterInput,
} from "../../domain/new-procedures-filter";
import { SubscriptionFilterType } from "../../domain/subscription-filter-type";
import { hashCanonicalFilterKey } from "../../infrastructure/canonical-filter-key-hash";
import {
    type RequestSubscriptionConfirmationResult,
    requestSubscriptionConfirmation,
} from "../request-subscription-confirmation/request-subscription-confirmation";

export interface SubscribeToNewProceduresInput {
    readonly email: string;
    readonly locale: CultureType;
    readonly filters: NewProceduresFilterInput;
    readonly ipAddress: string | null;
}

export async function subscribeToNewProcedures(
    input: SubscribeToNewProceduresInput,
): Promise<Result<RequestSubscriptionConfirmationResult>> {
    const email = input.email.trim().toLowerCase();
    const canonicalFilter = canonicalizeNewProceduresFilter(input.filters);

    return requestSubscriptionConfirmation({
        email,
        locale: input.locale,
        type: SubscriptionFilterType.NewProcedures,
        filter: canonicalFilter,
        canonicalFilterKey: hashCanonicalFilterKey(
            toCanonicalFilterKey(canonicalFilter),
        ),
        ipAddress: input.ipAddress,
    });
}
