import "server-only";

import type { Prisma } from "@/generated/prisma/client";

/**
 * Builds a case-insensitive substring filter for a string column, the building
 * block of every list `search` clause. Compose it into an `OR` (and any
 * relation nesting) at the repository, where the searchable fields are known:
 *
 * ```ts
 * const match = containsInsensitive(search);
 * const where = { OR: [{ firstName: match }, { email: match }] };
 * ```
 *
 * Case-insensitive matching relies on PostgreSQL's `ILIKE`, which Prisma emits
 * for `mode: "insensitive"`.
 */
export function containsInsensitive(value: string): Prisma.StringFilter {
    return { contains: value, mode: "insensitive" };
}
