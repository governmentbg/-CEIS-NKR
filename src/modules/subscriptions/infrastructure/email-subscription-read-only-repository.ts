import "server-only";

import { getDatabaseClient } from "@/building-blocks/infrastructure/database";
import type { SubscriptionFilterType } from "../domain/subscription-filter-type";
import type {
    EmailSubscriptionManagementRow,
    SubscriberDigestRow,
} from "./models/subscription-read-models";

export const emailSubscriptionReadOnlyRepository = {
    async findById(id: string): Promise<EmailSubscriptionManagementRow | null> {
        const row = await getDatabaseClient().emailSubscription.findUnique({
            where: { id },
            select: {
                id: true,
                email: true,
                locale: true,
                filters: {
                    select: { id: true, type: true, filter: true },
                    orderBy: { createdAt: "asc" },
                },
            },
        });

        if (!row) {
            return null;
        }

        return {
            id: row.id,
            email: row.email,
            locale: row.locale,
            filters: row.filters.map((filter) => ({
                id: filter.id,
                type: filter.type as SubscriptionFilterType,
                filter: filter.filter,
                relatedItem: null,
            })),
        };
    },

    // subscriptionIds scopes the digest sweep for parallel integration tests;
    // it must stay unset in production.
    async listForDigest(
        subscriptionIds?: readonly string[],
    ): Promise<readonly SubscriberDigestRow[]> {
        const rows = await getDatabaseClient().emailSubscription.findMany({
            where: subscriptionIds ? { id: { in: [...subscriptionIds] } } : {},
            select: {
                id: true,
                email: true,
                locale: true,
                filters: {
                    select: {
                        type: true,
                        filter: true,
                        canonicalFilterKey: true,
                    },
                },
            },
        });

        return rows.map((row) => ({
            emailSubscriptionId: row.id,
            email: row.email,
            locale: row.locale,
            filters: row.filters.map((filter) => ({
                type: filter.type as SubscriptionFilterType,
                filter: filter.filter,
                canonicalFilterKey: filter.canonicalFilterKey,
            })),
        }));
    },
};
