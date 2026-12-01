import { describe, expect, it } from "vitest";

import { applicationLogOperationType } from "@/building-blocks/application-log";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import {
    openHeldTransaction,
    waitForLockWaiter,
} from "@/tests/integration/held-transaction";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    buildConcessionBasicDataInput,
    completeSpecialLawConcessionData,
    createConcessionOfficer,
    createOfficerWithMigratedOpenConcession,
    createOfficerWithMigratedOpenZkConcession,
    createOfficerWithSpecialLawConcession,
    forceOpenConcession,
    readConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { enrichMigratedConcessionBasicDataAction } from "../../application/enrich-migrated-concession-basic-data/enrich-migrated-concession-basic-data.action";
import type { EnrichMigratedConcessionBasicDataFormInput } from "../../application/enrich-migrated-concession-basic-data/enrich-migrated-concession-basic-data.validation";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionRepository } from "../../infrastructure/concession-repository";

async function buildEnrichInput(
    concessionId: string,
    overrides: Partial<EnrichMigratedConcessionBasicDataFormInput> = {},
): Promise<EnrichMigratedConcessionBasicDataFormInput> {
    return buildConcessionBasicDataInput(await readConcession(concessionId), {
        concessionName: uniqueName("Обогатена концесия от процедура"),
        ...overrides,
    });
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

describe("enrichMigratedConcessionBasicDataAction", () => {
    describe("success", () => {
        it("saves the basic data, records the enrichment and keeps the status", async () => {
            // Arrange
            const { concessionId, employeeUserId } =
                await createOfficerWithMigratedOpenZkConcession();
            const input = await buildEnrichInput(concessionId, {
                estimatedValueEur: 2_100_000,
            });

            // Act
            const result = await enrichMigratedConcessionBasicDataAction(input);

            // Assert
            expectSuccessResult(result);
            const concession = await findConcession(concessionId);
            expect(concession.concessionName).toBe(input.concessionName);
            expect(concession.estimatedValueEur).toBe(input.estimatedValueEur);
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
                await createOfficerWithMigratedOpenZkConcession();
            const firstInput = await buildEnrichInput(concessionId);
            expectSuccessResult(
                await enrichMigratedConcessionBasicDataAction(firstInput),
            );
            const { basicDataEnrichedAt } = await findConcession(concessionId);

            // Act
            const result = await enrichMigratedConcessionBasicDataAction(
                await buildEnrichInput(concessionId),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.notAwaitingEnrichment,
            );
            const concession = await findConcession(concessionId);
            expect(concession.concessionName).toBe(firstInput.concessionName);
            expect(concession.basicDataEnrichedAt).toEqual(basicDataEnrichedAt);
        });

        it("refuses a save that waited on a concurrent enrichment of the same concession", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithMigratedOpenZkConcession();
            const firstInput = await buildEnrichInput(concessionId);
            const competingInput = await buildEnrichInput(concessionId);
            const heldEnrichment = await openHeldTransaction(() =>
                enrichMigratedConcessionBasicDataAction(firstInput),
            );

            // Act
            const competingEnrichment =
                enrichMigratedConcessionBasicDataAction(competingInput);
            const competitorWaitsOnLock = await waitForLockWaiter();
            await heldEnrichment.commit();
            const result = await competingEnrichment;

            // Assert
            expect(competitorWaitsOnLock).toBe(true);
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.notAwaitingEnrichment,
            );
            const concession = await findConcession(concessionId);
            expect(concession.concessionName).toBe(firstInput.concessionName);
        });

        it("refuses an open concession created in the registry", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            await completeSpecialLawConcessionData({ concessionId });
            await forceOpenConcession({ concessionId });

            // Act
            const result = await enrichMigratedConcessionBasicDataAction(
                await buildEnrichInput(concessionId),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.notAwaitingEnrichment,
            );
            const concession = await findConcession(concessionId);
            expect(concession.basicDataEnrichedAt).toBeNull();
        });

        it("persists nothing when the basic data is incomplete", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithMigratedOpenZkConcession();
            const { concessionName } = await findConcession(concessionId);
            const input = await buildEnrichInput(concessionId, {
                concessionName: " ",
            });

            // Act
            const result = await enrichMigratedConcessionBasicDataAction(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionName"]],
            });
            const concession = await findConcession(concessionId);
            expect(concession.concessionName).toBe(concessionName);
            expect(concession.basicDataEnrichedAt).toBeNull();
            expect(await findEnrichmentLogEntry(concessionId)).toBeNull();
        });

        it("refuses a migrated special-law concession, which is enriched with its reduced basic data", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithMigratedOpenConcession();

            // Act
            const result = await enrichMigratedConcessionBasicDataAction(
                await buildEnrichInput(concessionId),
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

        it("forbids an officer of another concedent", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithMigratedOpenZkConcession();
            const input = await buildEnrichInput(concessionId);
            await createConcessionOfficer({
                organizationName: uniqueName("Enrich Foreign Municipality"),
                concedentName: uniqueName("Enrich Foreign Concedent"),
            });

            // Act & Assert
            await expect(
                enrichMigratedConcessionBasicDataAction(input),
            ).rejects.toThrow();
            const concession = await findConcession(concessionId);
            expect(concession.basicDataEnrichedAt).toBeNull();
        });
    });
});
