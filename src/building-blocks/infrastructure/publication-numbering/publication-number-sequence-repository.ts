import "server-only";

import { getDatabaseClient } from "../database";

export const publicationNumberSequenceRepository = {
    // Allocates the next value of a named counter. The single-statement upsert
    // takes the counter row's lock, so concurrent allocations serialize and each
    // receives a distinct value; because the increment shares the caller's
    // transaction, a rollback releases it and leaves no gap. A counter is created
    // on first use and starts at 1.
    async nextValue(sequenceName: string): Promise<number> {
        const rows = await getDatabaseClient().$queryRaw<{ value: number }[]>`
            INSERT INTO "publication_number_sequence" ("name", "value")
            VALUES (${sequenceName}, 1)
            ON CONFLICT ("name")
            DO UPDATE SET "value" = "publication_number_sequence"."value" + 1
            RETURNING "value"
        `;

        const value = rows[0]?.value;

        if (value === undefined) {
            throw new Error(
                `Failed to allocate the next value for sequence "${sequenceName}".`,
            );
        }

        return value;
    },
};
