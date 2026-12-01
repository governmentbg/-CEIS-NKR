import "server-only";

import type { LegacyNoticeCurrency } from "@/generated/prisma/client";
import { getDatabaseClient } from "../../infrastructure/database";
import { PublicationFormStatus } from "../domain/publication-form-status";

export interface LegacyNoticeForm {
    readonly id: string;
    readonly legacyNoticeXml: string;
    readonly legacyNoticeCurrency: LegacyNoticeCurrency;
}

export interface LegacyMigrationReportRow {
    readonly section: string;
    readonly subject: string | null;
    readonly detail: string | null;
    readonly count: number | null;
}

const migratedNoticeWithXml = {
    isMigrated: true,
    status: PublicationFormStatus.Published,
    legacyNoticeXml: { not: null },
    legacyNoticeCurrency: { not: null },
} as const;

// Temporary migration code: deleted after the production migration, with the
// rest listed in src/workers/legacy-notice-pdfs/.
//
// ADR migration-0010: the migrated published forms whose legacy notice XML
// still has no PDF. Paged by id so a form that fails is not read again in the
// same run.
export const legacyNoticePdfReadOnlyRepository = {
    async findPageWithoutPdf(
        afterId: string | null,
        limit: number,
    ): Promise<LegacyNoticeForm[]> {
        const rows = await getDatabaseClient().publicationForm.findMany({
            where: {
                ...migratedNoticeWithXml,
                exportedDocumentId: null,
                ...(afterId ? { id: { gt: afterId } } : {}),
            },
            orderBy: { id: "asc" },
            take: limit,
            select: {
                id: true,
                legacyNoticeXml: true,
                legacyNoticeCurrency: true,
            },
        });

        return rows.flatMap(({ id, legacyNoticeXml, legacyNoticeCurrency }) =>
            legacyNoticeXml && legacyNoticeCurrency
                ? [{ id, legacyNoticeXml, legacyNoticeCurrency }]
                : [],
        );
    },

    countWithPdf(): Promise<number> {
        return getDatabaseClient().publicationForm.count({
            where: {
                ...migratedNoticeWithXml,
                exportedDocumentId: { not: null },
            },
        });
    },

    async findEurNoticeIds(): Promise<string[]> {
        const rows = await getDatabaseClient().publicationForm.findMany({
            where: { ...migratedNoticeWithXml, legacyNoticeCurrency: "EUR" },
            orderBy: { id: "asc" },
            select: { id: true },
        });

        return rows.map((row) => row.id);
    },
};

// The `legacy_migration` schema is created by the migration's SQL scripts, not
// by Prisma, so it exists only on a database the migration has run against.
export const legacyMigrationRepository = {
    async findActorId(): Promise<string> {
        const [row] = await getDatabaseClient().$queryRaw<{ id: string }[]>`
            SELECT legacy_migration.actor_id()::text AS id
        `;

        if (!row) {
            throw new Error("legacy_migration.actor_id() returned no row.");
        }

        return row.id;
    },

    async appendReport(
        script: string,
        rows: readonly LegacyMigrationReportRow[],
    ): Promise<void> {
        for (const row of rows) {
            await getDatabaseClient().$executeRaw`
                INSERT INTO legacy_migration.report (script, section, subject, detail, count)
                VALUES (${script}, ${row.section}, ${row.subject}, ${row.detail}, ${row.count})
            `;
        }
    },
};
