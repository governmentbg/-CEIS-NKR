import "server-only";

import {
    getDatabaseClient,
    type OmitAuditFields,
} from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";
import { SubscriptionConfirmation } from "../domain/subscription-confirmation";
import type { SubscriptionFilterType } from "../domain/subscription-filter-type";

type SubscriptionConfirmationRow = Prisma.SubscriptionConfirmationGetPayload<
    NonNullable<unknown>
>;

function toDomain(row: SubscriptionConfirmationRow): SubscriptionConfirmation {
    return new SubscriptionConfirmation({
        ...row,
        locale: row.locale as SubscriptionConfirmation["locale"],
        type: row.type as SubscriptionFilterType,
    });
}

export const subscriptionConfirmationRepository = {
    async save(confirmation: SubscriptionConfirmation): Promise<void> {
        const client = getDatabaseClient();
        const data = {
            email: confirmation.email,
            locale: confirmation.locale,
            type: confirmation.type,
            filter: confirmation.filter as Prisma.InputJsonValue,
            canonicalFilterKey: confirmation.canonicalFilterKey,
            codeHash: confirmation.codeHash,
            attemptCount: confirmation.attemptCount,
            lastSendFailed: confirmation.lastSendFailed,
            ipAddress: confirmation.ipAddress,
            sentAt: confirmation.sentAt,
        };

        if (!confirmation.isPersisted) {
            await client.subscriptionConfirmation.create({
                data: {
                    id: confirmation.id,
                    ...data,
                } satisfies OmitAuditFields<Prisma.SubscriptionConfirmationUncheckedCreateInput> as Prisma.SubscriptionConfirmationUncheckedCreateInput,
            });
        } else {
            await client.subscriptionConfirmation.update({
                data,
                where: { id: confirmation.id },
            });
        }

        confirmation.markPersisted();
    },

    async findByEmail(email: string): Promise<SubscriptionConfirmation | null> {
        const row =
            await getDatabaseClient().subscriptionConfirmation.findUnique({
                where: { email },
            });

        return row ? toDomain(row) : null;
    },

    async deleteById(id: string): Promise<void> {
        await getDatabaseClient().subscriptionConfirmation.delete({
            where: { id },
        });
    },
};
