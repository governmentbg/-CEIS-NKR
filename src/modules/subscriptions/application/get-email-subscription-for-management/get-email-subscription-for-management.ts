import "server-only";

import { getPubliclyVisibleConcession } from "@/modules/concessions/contract";
import { getPubliclyVisibleProcedure } from "@/modules/procedures/contract";
import type { ConcessionChangesFilter } from "../../domain/new-concessions-filter";
import type { ProcedureChangesFilter } from "../../domain/new-procedures-filter";
import { SubscriptionFilterType } from "../../domain/subscription-filter-type";
import { emailSubscriptionReadOnlyRepository } from "../../infrastructure/email-subscription-read-only-repository";
import type {
    EmailSubscriptionManagementFilterRow,
    EmailSubscriptionManagementRow,
} from "../../infrastructure/models/subscription-read-models";

export async function getEmailSubscriptionForManagement(
    id: string,
): Promise<EmailSubscriptionManagementRow | null> {
    const subscription = await emailSubscriptionReadOnlyRepository.findById(id);
    if (!subscription) {
        return null;
    }

    const filters = await Promise.all(
        subscription.filters.map(withRelatedItem),
    );

    return { ...subscription, filters };
}

async function withRelatedItem(
    filter: EmailSubscriptionManagementFilterRow,
): Promise<EmailSubscriptionManagementFilterRow> {
    if (filter.type === SubscriptionFilterType.ProcedureChanges) {
        const { procedureId } = filter.filter as ProcedureChangesFilter;
        return {
            ...filter,
            relatedItem: await getPubliclyVisibleProcedure(procedureId),
        };
    }

    if (filter.type === SubscriptionFilterType.ConcessionChanges) {
        const { concessionId } = filter.filter as ConcessionChangesFilter;
        return {
            ...filter,
            relatedItem: await getPubliclyVisibleConcession(concessionId),
        };
    }

    return filter;
}
