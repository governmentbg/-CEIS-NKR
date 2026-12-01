import { prisma } from "@/building-blocks/infrastructure/database";
import { FolderType } from "@/generated/prisma/client";

import { seededSharedSystemModerator } from "./seed-shared-fixtures";

// Direct database reads for tests. These run outside any unit-of-work, so they
// use `prisma` directly rather than getDatabaseClient() (which exists for
// application code that must join the ambient transaction).

// The system-admin bootstrap and content-library root folders seeded by
// prisma/seed.ts, plus the shared system-moderator employee seeded by
// seed-shared-fixtures.ts (the only seeded data in integration tests).
// Exposed as constants so tests and helpers reference the same values instead
// of re-typing literals.
export const seededSystemAdministrator = {
    uniqueIdentificationNumber: "0000000000",
    email: "system@nkr.bg",
} as const;

export const seededSystemAdminOrganization = {
    slug: "system-admin",
    name: "System Administration",
} as const;

export const seededStateConcessionsRootFolder = {
    name: "Държавни концесии",
} as const;

export const seededMunicipalConcessionsRootFolder = {
    name: "Общински концесии",
} as const;

export function findSeededSystemAdministrator() {
    return prisma.user.findUniqueOrThrow({
        where: { email: seededSystemAdministrator.email },
    });
}

export function findSeededSystemModerator() {
    return prisma.user.findUniqueOrThrow({
        where: { email: seededSharedSystemModerator.email },
    });
}

export function findSeededSystemAdminOrganization() {
    return prisma.organization.findUniqueOrThrow({
        where: { slug: seededSystemAdminOrganization.slug },
    });
}

export function findSeededStateConcessionsRootFolder() {
    return prisma.folder.findFirstOrThrow({
        where: {
            name: seededStateConcessionsRootFolder.name,
            parentFolderId: null,
            type: FolderType.system,
        },
    });
}

export function findSeededMunicipalConcessionsRootFolder() {
    return prisma.folder.findFirstOrThrow({
        where: {
            name: seededMunicipalConcessionsRootFolder.name,
            parentFolderId: null,
            type: FolderType.system,
        },
    });
}
