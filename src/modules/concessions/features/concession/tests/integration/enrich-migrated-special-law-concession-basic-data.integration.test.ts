import { describe, expect, it } from "vitest";

import { applicationLogOperationType } from "@/building-blocks/application-log";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    completeSpecialLawConcessionData,
    createConcessionOfficer,
    createOfficerWithMigratedOpenConcession,
    createOfficerWithMigratedOpenZkConcession,
    createSpecialLawConcession,
    forceOpenConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { enrichMigratedSpecialLawConcessionBasicDataAction } from "../../application/enrich-migrated-special-law-concession-basic-data/enrich-migrated-special-law-concession-basic-data.action";
import type { EnrichMigratedSpecialLawConcessionBasicDataFormInput } from "../../application/enrich-migrated-special-law-concession-basic-data/enrich-migrated-special-law-concession-basic-data.validation";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionRepository } from "../../infrastructure/concession-repository";
import { concessionTestingRepository } from "./concession-testing-repository";

function buildEnrichInput(
    concessionId: string,
    overrides: Partial<EnrichMigratedSpecialLawConcessionBasicDataFormInput> = {},
): EnrichMigratedSpecialLawConcessionBasicDataFormInput {
    return {
        concessionId,
        concessionName: uniqueName("Обогатена концесия за морски плаж"),
        concedentName: uniqueName("Министър на туризма"),
        geoLat: 43.21,
        geoLng: 28.01,
        ...overrides,
    };
}

async function findConcession(concessionId: string) {
    const concession = await concessionRepository.findById(concessionId);
    if (!concession) {
        throw new Error(`Expected concession ${concessionId} to exist.`);
    }

    return concession;
}

function findEnrichmentLogEntry(concessionId: string) {
    return applicationLogTestingRepository.findByOperationAndContextValue({
        operationType:
            applicationLogOperationType.migratedConcessionBasicDataEnriched,
        contextKey: "concessionId",
        contextValue: concessionId,
    });
}

describe("enrichMigratedSpecialLawConcessionBasicDataAction", () => {
    describe("success", () => {
        it("saves the reduced basic data, records the enrichment and keeps the status", async () => {
            // Arrange
            const { concessionId, employeeUserId } =
                await createOfficerWithMigratedOpenConcession();
            const input = buildEnrichInput(concessionId);

            // Act
            const result =
                await enrichMigratedSpecialLawConcessionBasicDataAction(input);

            // Assert
            expectSuccessResult(result);
            const concession = await findConcession(concessionId);
            expect(concession.concessionName).toBe(input.concessionName);
            expect(concession.concedentName).toBe(input.concedentName);
            expect(concession.geoLat).toBe(input.geoLat);
            expect(concession.geoLng).toBe(input.geoLng);
            expect(concession.basicDataEnrichedAt).not.toBeNull();
            expect(concession.status).toBe(ConcessionStatus.Open);
            const logEntry = await findEnrichmentLogEntry(concessionId);
            expect(logEntry?.createdByUserId).toBe(employeeUserId);
            expect(logEntry?.context).toEqual({ concessionId });
        });
    });

    describe("failure", () => {
        it("refuses a second save of an enriched concession", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithMigratedOpenConcession();
            const firstInput = buildEnrichInput(concessionId);
            expectSuccessResult(
                await enrichMigratedSpecialLawConcessionBasicDataAction(
                    firstInput,
                ),
            );

            // Act
            const result =
                await enrichMigratedSpecialLawConcessionBasicDataAction(
                    buildEnrichInput(concessionId),
                );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.notAwaitingEnrichment,
            );
            const concession = await findConcession(concessionId);
            expect(concession.concessionName).toBe(firstInput.concessionName);
        });

        it("refuses a migrated ЗПБ concession, which is enriched through its working copy", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Migrated Zpb Municipality"),
                concedentName: uniqueName("Migrated Zpb Concedent"),
            });
            const { concessionId } = await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                law: ConcessionLaw.Zpb,
                concessionName: uniqueName("Мигрирана концесия за добив"),
            });
            await completeSpecialLawConcessionData({ concessionId });
            await forceOpenConcession({ concessionId });
            await concessionTestingRepository.stampMigrated(concessionId);
            const { concessionName } = await findConcession(concessionId);

            // Act
            const result =
                await enrichMigratedSpecialLawConcessionBasicDataAction(
                    buildEnrichInput(concessionId),
                );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.enrichmentRequiresWorkingCopy,
            );
            const concession = await findConcession(concessionId);
            expect(concession.basicDataEnrichedAt).toBeNull();
            expect(concession.concessionName).toBe(concessionName);
        });

        it("refuses a migrated ЗК concession, which is enriched with its full basic data", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithMigratedOpenZkConcession();

            // Act
            const result =
                await enrichMigratedSpecialLawConcessionBasicDataAction(
                    buildEnrichInput(concessionId),
                );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.concessions.errors
                    .specialLawConcessionRequiresDedicatedUpdate,
            );
            const concession = await findConcession(concessionId);
            expect(concession.basicDataEnrichedAt).toBeNull();
        });

        it("persists nothing when the point on the map is missing", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithMigratedOpenConcession();
            const { concessionName } = await findConcession(concessionId);
            const input = buildEnrichInput(concessionId, { geoLat: null });

            // Act
            const result =
                await enrichMigratedSpecialLawConcessionBasicDataAction(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["geoLat"]],
            });
            const concession = await findConcession(concessionId);
            expect(concession.concessionName).toBe(concessionName);
            expect(concession.basicDataEnrichedAt).toBeNull();
            expect(await findEnrichmentLogEntry(concessionId)).toBeNull();
        });

        it("forbids an officer of another concedent", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithMigratedOpenConcession();
            const input = buildEnrichInput(concessionId);
            await createConcessionOfficer({
                organizationName: uniqueName("Enrich Foreign Municipality"),
                concedentName: uniqueName("Enrich Foreign Concedent"),
            });

            // Act & Assert
            await expect(
                enrichMigratedSpecialLawConcessionBasicDataAction(input),
            ).rejects.toThrow();
            const concession = await findConcession(concessionId);
            expect(concession.basicDataEnrichedAt).toBeNull();
        });
    });
});
