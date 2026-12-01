import "server-only";

import {
    getCurrentTransaction,
    getDatabaseClient,
} from "@/building-blocks/infrastructure/database";
import { User } from "../domain/user";

export const userRepository = {
    // Every save rewrites the whole row, so the read must hold the row lock
    // until the commit; otherwise a concurrent save, such as a ban, is
    // overwritten with the stale values read here.
    async findByIdForUpdate(id: string): Promise<User | null> {
        const transaction = getCurrentTransaction();

        if (!transaction) {
            throw new Error("A user can be locked only inside a transaction.");
        }

        const rows = await transaction.$queryRaw<{ id: string }[]>`
            SELECT "id" FROM "user" WHERE "id" = ${id}::uuid FOR UPDATE
        `;

        if (rows.length === 0) {
            return null;
        }

        const row = await transaction.user.findUnique({
            where: {
                id,
            },
        });

        return row ? new User(row) : null;
    },

    async update(user: User): Promise<void> {
        await getDatabaseClient().user.update({
            where: {
                id: user.id,
            },
            data: {
                culture: user.culture,
                email: user.email,
                emailVerified: user.emailVerified,
                firstName: user.firstName,
                middleName: user.middleName,
                imageDocumentId: user.imageDocumentId,
                imageUrl: user.imageUrl,
                lastName: user.lastName,
                phone: user.phone,
                uniqueIdentificationNumberHash:
                    user.uniqueIdentificationNumberHash,
                workPosition: user.workPosition,
                banned: user.banned,
                bannedAt: user.bannedAt,
            },
        });
    },
};
