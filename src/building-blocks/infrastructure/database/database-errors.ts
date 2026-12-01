import "server-only";

import { Prisma } from "@/generated/prisma/client";

export function isUniqueConstraintViolation(error: unknown): boolean {
    return (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
    );
}

// No row matched the write's `where` filter. On a filter that carries an
// expected state alongside the id, this is the lost race of an optimistic
// concurrency check rather than an infrastructure fault.
export function isRecordNotFoundError(error: unknown): boolean {
    return (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2025"
    );
}
