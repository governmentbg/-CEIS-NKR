import { prisma } from "@/building-blocks/infrastructure/database";
import type { Prisma } from "@/generated/prisma/client";

import type { ConcessionService } from "../../domain/concession";
import { ConcessionStatus } from "../../domain/concession-status";

const fixtureTerminatedOn = new Date("2026-01-15T00:00:00.000Z");

// Direct database reads/writes for concession integration assertions. Like
// the shared test-repository, these run outside any unit-of-work and use
// `prisma` directly (not getDatabaseClient()), reading or stamping committed
// state a Server Action left.
export const concessionTestingRepository = {
    // A soft-delete's `deletedAt` reaches the database only as "now", through
    // the real Server Action, so specs covering the hard-delete sweep's
    // retention window backdate it directly here.
    async setDeletedAt(concessionId: string, deletedAt: Date) {
        await prisma.concession.update({
            where: { id: concessionId },
            data: { deletedAt },
        });
    },

    // Only the legacy data migration marks a concession as migrated, writing
    // the row directly, so specs stamp that state here.
    async stampMigrated(concessionId: string) {
        await prisma.concession.update({
            where: { id: concessionId },
            data: { isMigrated: true },
        });
    },

    async stampBasicDataEnriched(concessionId: string) {
        await prisma.concession.update({
            where: { id: concessionId },
            data: { basicDataEnrichedAt: new Date() },
        });
    },

    // The previous registry holds no termination date, so the migration loads
    // a terminated concession without one, writing the row directly.
    async stampTerminatedWithoutDate(
        concessionId: string,
        isMigrated: boolean,
    ) {
        await prisma.concession.update({
            where: { id: concessionId },
            data: { isMigrated, status: "TERMINATED", terminatedOn: null },
        });
    },

    // Only the migration loads a BGN original, writing the row directly, so
    // specs stamp it here together with the provenance and status the CHECK
    // constraint ties it to.
    async stampBgnAmounts(
        concessionId: string,
        data: {
            readonly isMigrated: boolean;
            readonly status: ConcessionStatus;
            readonly estimatedValueBgn?: number;
            readonly investmentProgramAmountBgn?: number;
            readonly minimumConcessionRemunerationBgn?: number;
            readonly concessionPaymentsBgn?: number;
            readonly contractValueBgn?: number;
            readonly services?: readonly ConcessionService[];
        },
    ) {
        const { services, ...columns } = data;
        await prisma.concession.update({
            where: { id: concessionId },
            data: {
                ...columns,
                terminatedOn:
                    data.status === ConcessionStatus.Terminated
                        ? fixtureTerminatedOn
                        : null,
                ...(services
                    ? {
                          services:
                              services as unknown as Prisma.InputJsonValue,
                      }
                    : {}),
            },
        });
    },

    async findJointConcedentOrganizationIds(concessionId: string) {
        const jointConcedents = await prisma.concessionJointConcedent.findMany({
            where: { concessionId },
            select: { organizationId: true },
            orderBy: { position: "asc" },
        });

        return jointConcedents.map(
            (jointConcedent) => jointConcedent.organizationId,
        );
    },

    // Only the migration loads a procedure-born draft without its legacy
    // subject, writing the row directly, so specs stamp that state here.
    async stampMigratedWithoutLegacyProcedureSubject(concessionId: string) {
        await prisma.concession.update({
            where: { id: concessionId },
            data: {
                hasLegacyProcedureSubject: true,
                concessionSubjectType: null,
                constructionSubTypes: [],
                servicesSubTypes: [],
            },
        });
    },
};
