import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// A marker every row this file writes carries, so teardown removes exactly what
// the suite created and the assertions can find their own rows in a register
// that is deliberately unscoped and may hold rows from other runs.
export const e2eMarker = "E2E-A11Y";

export const fixtureIds = {
    organizationId: "e2e0a11c-0000-7000-8000-000000000001",
    concedentId: "e2e0a11c-0000-7000-8000-000000000002",
    concessionId: "e2e0a11c-0000-7000-8000-000000000003",
    concessionPublicationId: "e2e0a11c-0000-7000-8000-000000000004",
    procedureId: "e2e0a11c-0000-7000-8000-000000000005",
    procedurePublicationId: "e2e0a11c-0000-7000-8000-000000000006",
    procedureBatchId: "e2e0a11c-0000-7000-8000-000000000007",
} as const;

// No FK enforces the audit columns, and the same literal the seed uses keeps
// these rows recognisable as fixture data.
const auditUserId = "00000000-0000-0000-0000-000000000000";

// A bare client, not `@/building-blocks/infrastructure/database`: that module is
// `server-only`, and its audit extension would write an AuditEntry for every row
// written here.
export function createFixtureClient(): PrismaClient {
    const connectionString = process.env.DATABASE_URL;

    if (!connectionString) {
        throw new Error("DATABASE_URL must be configured before seeding.");
    }

    return new PrismaClient({
        adapter: new PrismaPg({ connectionString }),
    });
}

export async function seedRegisterFixtures(
    prisma: PrismaClient,
): Promise<void> {
    const publishedAt = new Date("2026-03-02T09:00:00.000Z");
    const audit = {
        createdByUserId: auditUserId,
        updatedByUserId: auditUserId,
    };

    await prisma.organization.upsert({
        where: { id: fixtureIds.organizationId },
        update: {},
        create: {
            id: fixtureIds.organizationId,
            name: `${e2eMarker} Концедент`,
            slug: "e2e-a11y-concedent",
            organizationType: "Concedent",
            ...audit,
        },
    });

    await prisma.concedent.upsert({
        where: { id: fixtureIds.concedentId },
        update: {},
        create: {
            id: fixtureIds.concedentId,
            organizationId: fixtureIds.organizationId,
            concedentType: "municipal",
            organizationName: `${e2eMarker} Община`,
            concedentName: `${e2eMarker} Община`,
            ...audit,
        },
    });

    // ЗУЧК rather than ЗК: the `concession_law_origin_check` constraint ties a
    // ЗК concession to a non-null threshold and, unless it was awarded under
    // Приложение № 4, to an originating procedure, so a special-law concession
    // is the simplest one that stands alone.
    await prisma.concession.upsert({
        where: { id: fixtureIds.concessionId },
        update: {},
        create: {
            id: fixtureIds.concessionId,
            concedentOrganizationId: fixtureIds.organizationId,
            law: "ZUCHK",
            origin: "SPECIAL_LAW",
            status: "OPEN",
            publicationNumber: `2257-9001/02.03.2026`,
            concessionName: `${e2eMarker} концесия за морски плаж`,
            concedentName: `${e2eMarker} Община`,
            concessionSubjectType: "SEA_BEACH",
            constructionSubTypes: [],
            servicesSubTypes: [],
            additionalCpvCodes: [],
            ...audit,
        },
    });

    await prisma.concessionPublication.upsert({
        where: { id: fixtureIds.concessionPublicationId },
        update: {},
        create: {
            id: fixtureIds.concessionPublicationId,
            concessionId: fixtureIds.concessionId,
            publicationFormId: "e2e0a11c-0000-7000-8000-00000000000a",
            formKey: "bg:zuchk-concession-award-notice",
            kind: "AWARD_NOTICE",
            status: "published",
            publishedAt,
            ...audit,
        },
    });

    // The registry file the procedure is entered in owns its Lot ID.
    await prisma.procedureBatch.upsert({
        where: { id: fixtureIds.procedureBatchId },
        update: {},
        create: {
            id: fixtureIds.procedureBatchId,
            publicationNumber: `1117-9002/02.03.2026`,
            concedentOrganizationId: fixtureIds.organizationId,
            status: "OPEN",
            ...audit,
        },
    });

    await prisma.procedure.upsert({
        where: { id: fixtureIds.procedureId },
        update: {},
        create: {
            id: fixtureIds.procedureId,
            concedentOrganizationId: fixtureIds.organizationId,
            status: "OPEN",
            concessionName: `${e2eMarker} процедура за строителство`,
            concedentName: `${e2eMarker} Община`,
            isAboveEuropeanThreshold: false,
            concessionSubjectType: "CONSTRUCTION",
            procedureType: "OPEN",
            batchId: fixtureIds.procedureBatchId,
            constructionSubTypes: [],
            servicesSubTypes: [],
            cpvAdditional: [],
            ...audit,
        },
    });

    await prisma.procedurePublication.upsert({
        where: { id: fixtureIds.procedurePublicationId },
        update: {},
        create: {
            id: fixtureIds.procedurePublicationId,
            procedureId: fixtureIds.procedureId,
            publicationFormId: "e2e0a11c-0000-7000-8000-00000000000b",
            formKey: "bg:bgp001",
            kind: "CONCESSION_NOTICE",
            status: "published",
            publishedAt,
            ...audit,
        },
    });
}
