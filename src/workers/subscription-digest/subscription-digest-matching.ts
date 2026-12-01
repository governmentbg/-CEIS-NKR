import {
    type CanonicalNewConcessionsFilter,
    type CanonicalNewProceduresFilter,
    type ConcessionChangesFilter,
    type ProcedureChangesFilter,
    type SubscriberDigestRow,
    SubscriptionFilterType,
} from "@/modules/subscriptions";

export interface NewProceduresFilterGroup {
    readonly criteria: CanonicalNewProceduresFilter;
    readonly rows: readonly SubscriberDigestRow[];
}

// Dedups NEW_PROCEDURES filters across every subscriber, not per email, so one
// findPubliclyVisibleProcedures call serves every subscriber sharing the exact
// same saved filter instead of one call per subscription row.
export function groupNewProceduresFiltersByCanonicalKey(
    rows: readonly SubscriberDigestRow[],
): readonly NewProceduresFilterGroup[] {
    const groups = new Map<
        string,
        {
            criteria: CanonicalNewProceduresFilter;
            rows: SubscriberDigestRow[];
        }
    >();

    for (const row of rows) {
        for (const filter of row.filters) {
            if (filter.type !== SubscriptionFilterType.NewProcedures) {
                continue;
            }

            const existing = groups.get(filter.canonicalFilterKey);

            if (existing) {
                existing.rows.push(row);
            } else {
                groups.set(filter.canonicalFilterKey, {
                    criteria: filter.filter as CanonicalNewProceduresFilter,
                    rows: [row],
                });
            }
        }
    }

    return [...groups.values()];
}

export interface ProcedureChangeSubscriptionGroup {
    readonly procedureId: string;
    readonly rows: readonly SubscriberDigestRow[];
}

// Collects the distinct set of subscribed procedure ids across every
// subscriber, so one findChangedPubliclyVisibleProcedures call checks all of
// them instead of one call per subscription row.
export function collectDistinctSubscribedProcedureIds(
    rows: readonly SubscriberDigestRow[],
): readonly ProcedureChangeSubscriptionGroup[] {
    const groups = new Map<string, SubscriberDigestRow[]>();

    for (const row of rows) {
        for (const filter of row.filters) {
            if (filter.type !== SubscriptionFilterType.ProcedureChanges) {
                continue;
            }

            const { procedureId } = filter.filter as ProcedureChangesFilter;
            const existing = groups.get(procedureId);

            if (existing) {
                existing.push(row);
            } else {
                groups.set(procedureId, [row]);
            }
        }
    }

    return [...groups.entries()].map(([procedureId, groupRows]) => ({
        procedureId,
        rows: groupRows,
    }));
}

export interface NewConcessionsFilterGroup {
    readonly criteria: CanonicalNewConcessionsFilter;
    readonly rows: readonly SubscriberDigestRow[];
}

// Dedups NEW_CONCESSIONS filters across every subscriber, not per email, so one
// findPubliclyVisibleConcessions call serves every subscriber sharing the exact
// same saved filter instead of one call per subscription row.
export function groupNewConcessionsFiltersByCanonicalKey(
    rows: readonly SubscriberDigestRow[],
): readonly NewConcessionsFilterGroup[] {
    const groups = new Map<
        string,
        {
            criteria: CanonicalNewConcessionsFilter;
            rows: SubscriberDigestRow[];
        }
    >();

    for (const row of rows) {
        for (const filter of row.filters) {
            if (filter.type !== SubscriptionFilterType.NewConcessions) {
                continue;
            }

            const existing = groups.get(filter.canonicalFilterKey);

            if (existing) {
                existing.rows.push(row);
            } else {
                groups.set(filter.canonicalFilterKey, {
                    criteria: filter.filter as CanonicalNewConcessionsFilter,
                    rows: [row],
                });
            }
        }
    }

    return [...groups.values()];
}

export interface ConcessionChangeSubscriptionGroup {
    readonly concessionId: string;
    readonly rows: readonly SubscriberDigestRow[];
}

// Collects the distinct set of subscribed concession ids across every
// subscriber, so one findChangedPubliclyVisibleConcessions call checks all of
// them instead of one call per subscription row.
export function collectDistinctSubscribedConcessionIds(
    rows: readonly SubscriberDigestRow[],
): readonly ConcessionChangeSubscriptionGroup[] {
    const groups = new Map<string, SubscriberDigestRow[]>();

    for (const row of rows) {
        for (const filter of row.filters) {
            if (filter.type !== SubscriptionFilterType.ConcessionChanges) {
                continue;
            }

            const { concessionId } = filter.filter as ConcessionChangesFilter;
            const existing = groups.get(concessionId);

            if (existing) {
                existing.push(row);
            } else {
                groups.set(concessionId, [row]);
            }
        }
    }

    return [...groups.entries()].map(([concessionId, groupRows]) => ({
        concessionId,
        rows: groupRows,
    }));
}
