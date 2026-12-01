import { readFileSync } from "node:fs";
import path from "node:path";

import { createUuid } from "@/building-blocks/domain/ids";
import { prisma } from "@/building-blocks/infrastructure/database";

import { OpeningDecisionDocumentType } from "../../domain/opening-decision-document-type";
import { OpeningDecisionStatus } from "../../domain/opening-decision-status";

// Direct database reads for opening-decision integration assertions. Like the
// shared test-repository, these run outside any unit-of-work and use `prisma`
// directly (not getDatabaseClient()), reading the committed state a Server
// Action left.

function insertDocumentRow(scopeId: string, userId: string) {
    return prisma.document.create({
        data: {
            id: createUuid(),
            name: "legacy-opening-decision.pdf",
            cloudName: createUuid(),
            bucket: "documents",
            contentType: "application/pdf",
            extension: "pdf",
            size: 1,
            sha256Hash: "0".repeat(64),
            scopeId,
            createdByUserId: userId,
            updatedByUserId: userId,
        },
        select: { id: true },
    });
}

// Splits a migration script into statements on the semicolons that end them,
// leaving those inside dollar-quoted (DO $$ … $$) bodies and string literals
// alone, so the statements can run one by one on a single connection.
function splitSqlStatements(sql: string): string[] {
    const statements: string[] = [];
    let current = "";
    let inDollarQuote = false;
    let inString = false;

    for (const line of sql.split("\n")) {
        if (!inDollarQuote && line.trimStart().startsWith("--")) {
            continue;
        }

        for (let index = 0; index < line.length; index++) {
            const character = line[index];

            if (!inString && line.startsWith("$$", index)) {
                inDollarQuote = !inDollarQuote;
                current += "$$";
                index++;
                continue;
            }
            if (character === "'") {
                inString = !inString;
            }
            if (character === ";" && !inDollarQuote && !inString) {
                statements.push(current.trim());
                current = "";
                continue;
            }
            current += character;
        }
        current += "\n";
    }

    return [...statements, current.trim()].filter(
        (statement) => statement.length > 0,
    );
}

export const openingDecisionTestingRepository = {
    // A repeat procedure used to receive its own opening decision; nothing
    // creates one any more (ADR 0039), so the migration spec writes that
    // legacy state directly: a signed decision with a generated version, its
    // publication snapshot and the signed document.
    async insertLegacyRepeatOpeningDecision(
        procedureId: string,
        userId: string,
    ) {
        const openingDecisionId = createUuid();
        const [generated, snapshot, signed] = await Promise.all([
            insertDocumentRow(openingDecisionId, userId),
            insertDocumentRow(openingDecisionId, userId),
            insertDocumentRow(openingDecisionId, userId),
        ]);
        await prisma.openingDecision.create({
            data: {
                id: openingDecisionId,
                procedureId,
                isForProcedureAboveEuropeanThreshold: false,
                status: OpeningDecisionStatus.Signed,
                additionalOperativeClauses: [],
                signedOpeningDecisionDocumentId: signed.id,
                decisionNumber: "OD-legacy",
                decisionDate: new Date("2026-01-10T00:00:00.000Z"),
                createdByUserId: userId,
                updatedByUserId: userId,
            },
        });
        await prisma.openingDecisionDocument.create({
            data: {
                id: createUuid(),
                openingDecisionId,
                type: OpeningDecisionDocumentType.ConcedentSignature,
                documentId: generated.id,
                publicationDocumentId: snapshot.id,
                createdByUserId: userId,
                updatedByUserId: userId,
            },
        });

        return {
            openingDecisionId,
            documentIds: [generated.id, snapshot.id, signed.id],
        };
    },
    countDocumentsByIds(ids: readonly string[]) {
        return prisma.document.count({ where: { id: { in: [...ids] } } });
    },
    countDocumentsByOpeningDecisionId(openingDecisionId: string) {
        return prisma.openingDecisionDocument.count({
            where: { openingDecisionId },
        });
    },
    // Runs a migration script the way prisma migrate deploy applies it, one
    // connection for every statement, so its temporary tables stay visible.
    async runMigration(migrationName: string) {
        const sql = readFileSync(
            path.join(
                process.cwd(),
                "prisma",
                "migrations",
                migrationName,
                "migration.sql",
            ),
            "utf8",
        );

        await prisma.$transaction(async (transaction) => {
            for (const statement of splitSqlStatements(sql)) {
                await transaction.$executeRawUnsafe(statement);
            }
        });
    },
    findById(id: string) {
        return prisma.openingDecision.findUnique({ where: { id } });
    },
    findByProcedureId(procedureId: string) {
        return prisma.openingDecision.findUnique({ where: { procedureId } });
    },
    findDocumentsByOpeningDecisionId(openingDecisionId: string) {
        return prisma.openingDecisionDocument.findMany({
            where: { openingDecisionId },
            orderBy: { createdAt: "asc" },
        });
    },
    findDocumentById(id: string) {
        return prisma.document.findUnique({ where: { id } });
    },
    // Generation now refuses a decision with no publication, so a version
    // without a snapshot can only be one written before that rule existed. The
    // archive still has to answer for those, and this is the only way to put the
    // database in that state.
    async clearDocumentPublicationSnapshot(id: string) {
        await prisma.openingDecisionDocument.update({
            where: { id },
            data: { publicationDocumentId: null },
        });
    },
    // No Server Action can reach the Signed status yet (the signed-document
    // upload feature is pending), so publish-flow specs set it directly. The
    // decision details are what the notice's approval-decision fields bind to,
    // so specs that publish a notice pass them too.
    async markSigned(
        procedureId: string,
        decision?: {
            readonly decisionNumber: string;
            readonly decisionDate: Date;
        },
    ) {
        await prisma.openingDecision.update({
            where: { procedureId },
            data: { status: OpeningDecisionStatus.Signed, ...decision },
        });
    },
};
