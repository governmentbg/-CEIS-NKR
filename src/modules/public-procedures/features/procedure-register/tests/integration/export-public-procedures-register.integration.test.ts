import { describe, expect, it } from "vitest";

import { getTranslator, str } from "@/building-blocks/application/localization";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    createConcedentOfficer,
    createPublishedProcedureForOfficer,
    createRepeatOfPublishedProcedure,
} from "@/tests/integration/public-procedure-register-initial-data-factory";
import { renameConcedentProfile } from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { readZipEntryText } from "@/tests/zip-archive-reader";

import {
    exportPublicProceduresRegisterToCsv,
    exportPublicProceduresRegisterToExcel,
} from "../../application/export-public-procedures-register/export-public-procedures-register";

const publishedAt = new Date("2024-01-01T10:00:00.000Z");
const terminationDecisionDate = new Date("2024-02-01T10:00:00.000Z");
const repeatPublishedAt = new Date("2024-03-01T10:00:00.000Z");

// An original and its repeat under one concedent, so a concedent filter selects
// exactly the registry file's rows.
async function createOriginalWithRepeat(
    label: string,
    repeatNoticePublishedAt: Date | null,
) {
    const concedentName = uniqueName(`Export ${label} Concedent`);
    const originalName = uniqueName(`Export ${label} Original`);
    const repeatName = uniqueName(`Export ${label} Repeat`);
    await createConcedentOfficer({
        organizationName: uniqueName(`Export ${label} Municipality`),
        concedentName,
    });
    const { procedureId } = await createPublishedProcedureForOfficer({
        concessionName: originalName,
        publicationNumber: uniqueName("152-001"),
        publishedAt,
    });
    await createRepeatOfPublishedProcedure({
        originalProcedureId: procedureId,
        concessionName: repeatName,
        terminationDecisionDate,
        noticePublishedAt: repeatNoticePublishedAt,
    });

    return { concedentName, originalName, repeatName };
}

function findRow(rows: readonly string[], concessionName: string) {
    return rows.find((row) => row.includes(concessionName));
}

describe("exportPublicProceduresRegisterToExcel", () => {
    describe("success", () => {
        it("writes a workbook holding the rows the same filters select", async () => {
            // Arrange
            const concedentName = uniqueName("Export Excel Concedent");
            const concessionName = uniqueName("Export Excel Concession");
            await createConcedentOfficer({
                organizationName: uniqueName("Export Excel Municipality"),
                concedentName,
            });
            await createPublishedProcedureForOfficer({
                concessionName,
                publicationNumber: uniqueName("150-001"),
                publishedAt,
            });

            // Act
            const result = await exportPublicProceduresRegisterToExcel({
                concedent: concedentName,
            });

            // Assert
            const worksheet = readZipEntryText(
                result.content,
                "xl/worksheets/sheet1.xml",
            );
            expect(result.fileName).toMatch(/\.xlsx$/);
            expect(result.isTruncated).toBe(false);
            expect(worksheet).toContain(concessionName);
            expect(worksheet).toContain(concedentName);
        });

        it("writes only the header row when no entry matches the filters", async () => {
            // Act
            const result = await exportPublicProceduresRegisterToExcel({
                concedent: uniqueName("Export Excel No Match"),
            });

            // Assert
            const worksheet = readZipEntryText(
                result.content,
                "xl/worksheets/sheet1.xml",
            );
            expect(worksheet).toContain('<row r="1">');
            expect(worksheet).not.toContain('<row r="2">');
        });
    });
});

describe("exportPublicProceduresRegisterToCsv", () => {
    describe("success", () => {
        it("writes a CSV file holding the rows the same filters select", async () => {
            // Arrange
            const concedentName = uniqueName("Export Csv Concedent");
            const concessionName = uniqueName("Export Csv Concession");
            await createConcedentOfficer({
                organizationName: uniqueName("Export Csv Municipality"),
                concedentName,
            });
            await createPublishedProcedureForOfficer({
                concessionName,
                publicationNumber: uniqueName("151-001"),
                publishedAt,
            });

            // Act
            const result = await exportPublicProceduresRegisterToCsv({
                concedent: concedentName,
            });

            // Assert
            const csv = result.content.toString("utf8");
            expect(result.fileName).toMatch(/\.csv$/);
            expect(result.isTruncated).toBe(false);
            expect(csv).toContain(concessionName);
            expect(csv).toContain(concedentName);
        });

        it("writes a migrated procedure's legacy subject label and leaves its missing procedure type blank", async () => {
            // Arrange
            const concedentName = uniqueName("Export Csv Legacy Concedent");
            const concessionName = uniqueName("Export Csv Legacy Concession");
            await createConcedentOfficer({
                organizationName: uniqueName("Export Csv Legacy Municipality"),
                concedentName,
            });
            const { procedureId } = await createPublishedProcedureForOfficer({
                concessionName,
                publicationNumber: uniqueName("151-002"),
                publishedAt,
            });
            await prisma.procedure.update({
                where: { id: procedureId },
                data: {
                    isMigrated: true,
                    concessionSubjectType: "LEGACY_SERVICES_ZK_2006",
                    procedureType: null,
                },
            });
            const t = await getTranslator();
            const legacySubjectLabel = t(
                str.common.migratedRecord.legacySubjectTypes.servicesZk2006,
            );

            // Act
            const result = await exportPublicProceduresRegisterToCsv({
                concedent: concedentName,
            });

            // Assert
            const rows = result.content.toString("utf8").trim().split("\r\n");
            expect(rows).toHaveLength(2);
            expect(rows[1]).toContain(concessionName);
            expect(rows[1]).toContain(legacySubjectLabel);
        });

        it("writes the concedent name the procedure states rather than the renamed profile name", async () => {
            // Arrange
            const statedConcedentName = uniqueName(
                "Export Csv Stated Concedent",
            );
            const renamedConcedentName = uniqueName(
                "Export Csv Renamed Concedent",
            );
            const concessionName = uniqueName("Export Csv Renamed Concession");
            const { organizationId } = await createConcedentOfficer({
                organizationName: uniqueName("Export Csv Renamed Municipality"),
                concedentName: statedConcedentName,
            });
            await createPublishedProcedureForOfficer({
                concessionName,
                publicationNumber: uniqueName("151-003"),
                publishedAt,
            });
            await renameConcedentProfile({
                organizationId,
                concedentName: renamedConcedentName,
            });

            // Act
            const result = await exportPublicProceduresRegisterToCsv({
                concedent: renamedConcedentName,
            });

            // Assert
            const rows = result.content.toString("utf8").trim().split("\r\n");
            expect(rows).toHaveLength(2);
            expect(rows[1]).toContain(concessionName);
            expect(rows[1]).toContain(statedConcedentName);
            expect(rows[1]).not.toContain(renamedConcedentName);
        });

        it("writes each procedure's place among its registry file's public procedures", async () => {
            // Arrange
            const { concedentName, originalName, repeatName } =
                await createOriginalWithRepeat(
                    "Csv Timeline",
                    repeatPublishedAt,
                );
            const t = await getTranslator();

            // Act
            const result = await exportPublicProceduresRegisterToCsv({
                concedent: concedentName,
            });

            // Assert
            const rows = result.content.toString("utf8").trim().split("\r\n");
            expect(rows[0]).toContain(
                t(str.procedures.publicRegister.export.batchOrdinalColumn),
            );
            expect(findRow(rows, originalName)).toContain(
                `${t(str.procedures.batch.timeline.original)} 1/2`,
            );
            expect(findRow(rows, repeatName)).toContain(
                `${t(str.procedures.batch.timeline.repeat)} 2/2`,
            );
        });

        it("leaves the place empty while the registry file's repeat is not public", async () => {
            // Arrange
            const { concedentName, originalName } =
                await createOriginalWithRepeat("Csv Draft Repeat", null);
            const t = await getTranslator();

            // Act
            const result = await exportPublicProceduresRegisterToCsv({
                concedent: concedentName,
            });

            // Assert
            const rows = result.content.toString("utf8").trim().split("\r\n");
            expect(rows).toHaveLength(2);
            expect(findRow(rows, originalName)).not.toContain(
                t(str.procedures.batch.timeline.original),
            );
        });

        it("writes only the header row when no entry matches the filters", async () => {
            // Act
            const result = await exportPublicProceduresRegisterToCsv({
                concedent: uniqueName("Export Csv No Match"),
            });

            // Assert
            const lines = result.content.toString("utf8").trim().split("\r\n");
            expect(lines).toHaveLength(1);
        });
    });
});
