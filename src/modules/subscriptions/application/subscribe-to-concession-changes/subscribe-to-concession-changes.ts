import "server-only";

import { str } from "@/building-blocks/application/localization";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { isConcessionPubliclyVisible } from "@/modules/concessions/contract";
import { toCanonicalFilterKey } from "../../domain/canonical-subscription-filter";
import { canonicalizeConcessionChangesFilter } from "../../domain/new-concessions-filter";
import { SubscriptionFilterType } from "../../domain/subscription-filter-type";
import { hashCanonicalFilterKey } from "../../infrastructure/canonical-filter-key-hash";
import {
    type RequestSubscriptionConfirmationResult,
    requestSubscriptionConfirmation,
} from "../request-subscription-confirmation/request-subscription-confirmation";

export interface SubscribeToConcessionChangesInput {
    readonly email: string;
    readonly locale: CultureType;
    readonly concessionId: string;
    readonly ipAddress: string | null;
}

export async function subscribeToConcessionChanges(
    input: SubscribeToConcessionChangesInput,
): Promise<Result<RequestSubscriptionConfirmationResult>> {
    const email = input.email.trim().toLowerCase();

    const isVisible = await isConcessionPubliclyVisible(input.concessionId);
    if (!isVisible) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    const canonicalFilter = canonicalizeConcessionChangesFilter(
        input.concessionId,
    );

    return requestSubscriptionConfirmation({
        email,
        locale: input.locale,
        type: SubscriptionFilterType.ConcessionChanges,
        filter: canonicalFilter,
        canonicalFilterKey: hashCanonicalFilterKey(
            toCanonicalFilterKey(canonicalFilter),
        ),
        ipAddress: input.ipAddress,
    });
}
