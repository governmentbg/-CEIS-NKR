import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { EmailSubscription } from "../domain/email-subscription";
import type { SubscriptionFilterType } from "../domain/subscription-filter-type";

type EmailSubscriptionRow = Prisma.EmailSubscriptionGetPayload<{
    include: { filters: true };
}>;

function toDomain(row: EmailSubscriptionRow): EmailSubscription {
    return new EmailSubscription({
        ...row,
        locale: row.locale as EmailSubscription["locale"],
        filters: row.filters.map((filter) => ({
            ...filter,
            type: filter.type as SubscriptionFilterType,
        })),
    });
}

export const emailSubscriptionRepository = {
    async save(emailSubscription: EmailSubscription): Promise<void> {
        const client = getDatabaseClient();

        if (!emailSubscription.isPersisted) {
            await client.emailSubscription.create({
                data: {
                    id: emailSubscription.id,
                    email: emailSubscription.email,
                    locale: emailSubscription.locale,
                } satisfies OmitAuditFields<Prisma.EmailSubscriptionUncheckedCreateInput> as Prisma.EmailSubscriptionUncheckedCreateInput,
            });
        } else if (emailSubscription.hasPendingRootChanges) {
            await client.emailSubscription.update({
                data: {
                    locale: emailSubscription.locale,
                },
                where: { id: emailSubscription.id },
            });
        }

        for (const filter of emailSubscription.addedFilters) {
            await client.subscriptionFilter.create({
                data: {
                    id: filter.id,
                    emailSubscriptionId: filter.emailSubscriptionId,
                    type: filter.type,
                    filter: filter.filter as Prisma.InputJsonValue,
                    canonicalFilterKey: filter.canonicalFilterKey,
                } satisfies OmitAuditFields<Prisma.SubscriptionFilterUncheckedCreateInput> as Prisma.SubscriptionFilterUncheckedCreateInput,
            });
        }

        for (const filter of emailSubscription.updatedFilters) {
            await client.subscriptionFilter.update({
                data: {
                    filter: filter.filter as Prisma.InputJsonValue,
                    canonicalFilterKey: filter.canonicalFilterKey,
                },
                where: { id: filter.id },
            });
        }

        for (const filterId of emailSubscription.removedFilterIds) {
            await client.subscriptionFilter.delete({ where: { id: filterId } });
        }

        emailSubscription.markPersisted();
    },

    async findByEmail(email: string): Promise<EmailSubscription | null> {
        const row = await getDatabaseClient().emailSubscription.findUnique({
            where: { email },
            include: { filters: true },
        });

        return row ? toDomain(row) : null;
    },

    async findById(id: string): Promise<EmailSubscription | null> {
        const row = await getDatabaseClient().emailSubscription.findUnique({
            where: { id },
            include: { filters: true },
        });

        return row ? toDomain(row) : null;
    },
};
