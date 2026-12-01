import { PrismaPg } from "@prisma/adapter-pg";

import { createUuid } from "@/building-blocks/domain/ids";
import { PrismaClient } from "@/generated/prisma/client";

// Runs once in global-setup, before any test file starts, so there is no
// concurrent-creation race to guard against (unlike a lazily-created fixture,
// which many parallel test files could try to create at once). Kept out of
// prisma/seed.ts because that script also bootstraps real environments; this
// fixture must never exist outside the integration test database.
export const seededSharedSystemModerator = {
    email: "shared-system-moderator@example.test",
} as const;

const sharedSystemModeratorRole = "system_moderator";
const systemAdminOrganizationSlug = "system-admin";
const auditUserId = "00000000-0000-0000-0000-000000000000";

export async function seedSharedSystemModerator(): Promise<void> {
    const connectionString = process.env.DATABASE_URL;

    if (!connectionString) {
        throw new Error("DATABASE_URL is not set.");
    }

    const prisma = new PrismaClient({
        adapter: new PrismaPg({ connectionString }),
    });

    try {
        const organization = await prisma.organization.findUniqueOrThrow({
            where: { slug: systemAdminOrganizationSlug },
        });

        const now = new Date();
        const user = await prisma.user.upsert({
            where: { email: seededSharedSystemModerator.email },
            update: {},
            create: {
                id: createUuid(),
                firstName: "Shared",
                lastName: "Moderator",
                email: seededSharedSystemModerator.email,
                emailVerified: true,
                createdAt: now,
                updatedAt: now,
            },
        });

        await prisma.employee.upsert({
            where: {
                userId_organizationId: {
                    userId: user.id,
                    organizationId: organization.id,
                },
            },
            update: {},
            create: {
                id: createUuid(),
                userId: user.id,
                organizationId: organization.id,
                role: sharedSystemModeratorRole,
                createdByUserId: auditUserId,
                updatedByUserId: auditUserId,
            },
        });
    } finally {
        await prisma.$disconnect();
    }
}
