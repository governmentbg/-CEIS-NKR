import { describe, expect, it } from "vitest";

import { formatDate } from "@/building-blocks/application/format";
import { settlements } from "@/building-blocks/domain/nomenclatures";
import {
    createConcessionOfficer,
    createRegisteredConcession,
    createRegisteredSpecialLawConcessionWithStaleBasicData,
} from "@/tests/integration/public-concession-register-initial-data-factory";
import { renameConcedentProfile } from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { readZipEntryText } from "@/tests/zip-archive-reader";

import {
    exportPublicConcessionsRegisterToCsv,
    exportPublicConcessionsRegisterToExcel,
} from "../../application/export-public-concessions-register/export-public-concessions-register";

const openedAt = new Date("2024-01-01T10:00:00.000Z");
const staleSettlement = settlements.all[0];

describe("exportPublicConcessionsRegisterToExcel", () => {
    describe("success", () => {
        it("writes a workbook holding the rows the same filters select", async () => {
            // Arrange
            const concedentName = uniqueName("Export Excel Concedent");
            const concessionName = uniqueName("Export Excel Concession");
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Export Excel Municipality"),
                concedentName,
            });
            await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName,
                openedAt,
                sequence: 1,
            });

            // Act
            const result = await exportPublicConcessionsRegisterToExcel({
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
            const result = await exportPublicConcessionsRegisterToExcel({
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

describe("exportPublicConcessionsRegisterToCsv", () => {
    describe("success", () => {
        it("writes a CSV file holding the rows the same filters select", async () => {
            // Arrange
            const concedentName = uniqueName("Export Csv Concedent");
            const concessionName = uniqueName("Export Csv Concession");
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Export Csv Municipality"),
                concedentName,
            });
            await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName,
                openedAt,
                sequence: 1,
            });

            // Act
            const result = await exportPublicConcessionsRegisterToCsv({
                concedent: concedentName,
            });

            // Assert
            const csv = result.content.toString("utf8");
            expect(result.fileName).toMatch(/\.csv$/);
            expect(result.isTruncated).toBe(false);
            expect(csv).toContain(concessionName);
            expect(csv).toContain(concedentName);
        });

        it("leaves the hidden columns of a special-law row empty although its stale values remain", async () => {
            // Arrange
            const concedentName = uniqueName(
                "Export Csv Special Law Concedent",
            );
            const concessionName = uniqueName(
                "Export Csv Special Law Concession",
            );
            const concessionaireName = uniqueName(
                "Export Csv Stale Concessionaire",
            );
            const contractSignedOn = new Date("2024-02-01T00:00:00.000Z");
            const contractStartsOn = new Date("2024-03-01T00:00:00.000Z");
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName(
                    "Export Csv Special Law Municipality",
                ),
                concedentName,
            });
            await createRegisteredSpecialLawConcessionWithStaleBasicData({
                concedentOrganizationId: organizationId,
                concessionName,
                openedAt,
                sequence: 1,
                staleBasicData: {
                    concessionaireName,
                    placesOfPerformance: [
                        {
                            settlement: staleSettlement.id,
                            municipality: staleSettlement.municipalityId,
                        },
                    ],
                    contractSignedOn,
                    contractStartsOn,
                    contractValueEur: 1_250_000.5,
                    contractDurationMonths: 60,
                    subjectShortDescription: "Остаряло описание на предмета",
                    objectShortDescription: "Остаряло описание на обекта",
                    concessionTerritory: "Остаряла концесионна територия",
                },
            });

            // Act
            const result = await exportPublicConcessionsRegisterToCsv({
                concedent: concedentName,
            });

            // Assert
            const csv = result.content.toString("utf8");
            expect(csv).toContain(concessionName);
            expect(csv).not.toContain(concessionaireName);
            expect(csv).not.toContain(staleSettlement.name);
            expect(csv).not.toContain(formatDate(contractSignedOn));
            expect(csv).not.toContain(formatDate(contractStartsOn));
        });

        it("writes the concedent name the concession states rather than the renamed profile name", async () => {
            // Arrange
            const statedConcedentName = uniqueName(
                "Export Csv Stated Concedent",
            );
            const renamedConcedentName = uniqueName(
                "Export Csv Renamed Concedent",
            );
            const concessionName = uniqueName("Export Csv Renamed Concession");
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Export Csv Renamed Municipality"),
                concedentName: statedConcedentName,
            });
            await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName,
                openedAt,
                sequence: 1,
            });
            await renameConcedentProfile({
                organizationId,
                concedentName: renamedConcedentName,
            });

            // Act
            const result = await exportPublicConcessionsRegisterToCsv({
                concedent: renamedConcedentName,
            });

            // Assert
            const rows = result.content.toString("utf8").trim().split("\r\n");
            expect(rows).toHaveLength(2);
            expect(rows[1]).toContain(concessionName);
            expect(rows[1]).toContain(statedConcedentName);
            expect(rows[1]).not.toContain(renamedConcedentName);
        });

        it("writes only the header row when no entry matches the filters", async () => {
            // Act
            const result = await exportPublicConcessionsRegisterToCsv({
                concedent: uniqueName("Export Csv No Match"),
            });

            // Assert
            const lines = result.content.toString("utf8").trim().split("\r\n");
            expect(lines).toHaveLength(1);
        });
    });
});
