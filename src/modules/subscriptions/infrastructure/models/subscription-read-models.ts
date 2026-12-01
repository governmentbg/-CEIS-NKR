import type { CultureType } from "@/building-blocks/domain/culture-type";
import type { SubscriptionFilterType } from "../../domain/subscription-filter-type";

export interface SubscriberDigestFilterRow {
    readonly type: SubscriptionFilterType;
    readonly filter: unknown;
    readonly canonicalFilterKey: string;
}

export interface SubscriberDigestRow {
    readonly emailSubscriptionId: string;
    readonly email: string;
    readonly locale: CultureType;
    readonly filters: readonly SubscriberDigestFilterRow[];
}

/** The procedure/concession a ProcedureChanges/ConcessionChanges filter watches, resolved for display. */
export interface EmailSubscriptionManagementRelatedItem {
    readonly concessionName: string;
    readonly publicationNumber: string | null;
}

export interface EmailSubscriptionManagementFilterRow {
    readonly id: string;
    readonly type: SubscriptionFilterType;
    readonly filter: unknown;
    /**
     * Populated only for ProcedureChanges/ConcessionChanges filters, by
     * get-email-subscription-for-management (an application-layer concern —
     * this read-only repository stays scoped to this module's own tables).
     * Null there too if the referenced item is no longer publicly visible.
     */
    readonly relatedItem: EmailSubscriptionManagementRelatedItem | null;
}

export interface EmailSubscriptionManagementRow {
    readonly id: string;
    readonly email: string;
    readonly locale: CultureType;
    readonly filters: readonly EmailSubscriptionManagementFilterRow[];
}
