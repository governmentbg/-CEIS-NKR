import { describe, expect, it } from "vitest";

import { applicationLogOperationType } from "@/building-blocks/application-log";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    cpvCodes,
    nutsCodes,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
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

import { enrichMigratedProcedureBasicDataAction } from "../../application/enrich-migrated-procedure-basic-data/enrich-migrated-procedure-basic-data.action";
import type { EnrichMigratedProcedureBasicDataFormInput } from "../../application/enrich-migrated-procedure-basic-data/enrich-migrated-procedure-basic-data.validation";
import { ConcessionSubjectType } from "../../domain/concession-subject-type";
import { ProcedureStatus } from "../../domain/procedure-status";
import { ProcedureType } from "../../domain/procedure-type";
import { ServicesSubType } from "../../domain/services-sub-type";
import {
    createConcedentOfficer,
    createMigratedOpenProcedureForOfficer,
    createProcedureForOfficer,
} from "./procedure-initial-data-factory";
import { procedureTestingRepository } from "./procedure-testing-repository";

const pastDeadline = new Date("2025-03-14T09:00:00.000Z");
const seededSettlement = settlements.all[0];

function futureDeadline(): Date {
    return new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
}

function buildEnrichInput(
    procedureId: string,
    overrides: Partial<EnrichMigratedProcedureBasicDataFormInput> = {},
): EnrichMigratedProcedureBasicDataFormInput {
    return {
        procedureId,
        concessionName: uniqueName("Enriched Migrated Harbour Concession"),
        concedentName: "Кмет на община Тестово",
        jointConcedentNames: [],
        concessionSubjectType: ConcessionSubjectType.Services,
        constructionSubTypes: [],
        servicesSubTypes: [ServicesSubType.Business],
        isSectorActivity: false,
        isReservedConcession: false,
        subjectShortDescription:
            "Обогатеното описание на предмета на мигрираната концесия, достатъчно подробно за проверката.",
        cpvMain: cpvCodes.all[0].id,
        cpvAdditional: [],
        businessActivities: [
            {
                key: createUuid(),
                description: "Стопански дейности с обекта на концесията.",
            },
        ],
        objectSettlement: seededSettlement.id,
        objectMunicipality: seededSettlement.municipalityId,
        objectNutsCode: nutsCodes.all[0].id,
        objectShortDescription:
            "Обектът на мигрираната концесия, описан подробно.",
        concessionTerritory: null,
        hasAccessories: null,
        accessoriesDescription: null,
        geoLat: 42.5,
        geoLng: 23.25,
        estimatedValueEur: 1_500_000,
        maxDurationMonths: 120,
        durationCanChangeByOffer: false,
        procedureType: ProcedureType.Open,
        submissionDeadline: futureDeadline(),
        awardCriteria: [{ criterionName: "Цена", relativeWeight: 100 }],
        euFunded: false,
        euProjectInfo: null,
        ...overrides,
    };
}

async function createMigratedProcedure(
    label: string,
    options: {
        readonly status?:
            | typeof ProcedureStatus.Open
            | typeof ProcedureStatus.Suspended;
        readonly submissionDeadline?: Date | null;
    } = {},
) {
    const officer = await createConcedentOfficer({
        organizationName: uniqueName(`Enrich ${label} Municipality`),
        concedentName: uniqueName(`Enrich ${label} Concedent`),
    });
    const { procedureId } = await createMigratedOpenProcedureForOfficer({
        concessionName: uniqueName(`Migrated ${label} Concession`),
        status: options.status ?? ProcedureStatus.Open,
        submissionDeadline: options.submissionDeadline ?? pastDeadline,
    });

    return { ...officer, procedureId };
}

async function findProcedure(procedureId: string) {
    const row = await procedureTestingRepository.findById(procedureId);
    if (!row) {
        throw new Error(`Expected procedure ${procedureId} to exist.`);
    }

    return row;
}

describe("enrichMigratedProcedureBasicDataAction", () => {
    describe("success", () => {
        it("saves the basic data, records the enrichment and keeps the status", async () => {
            // Arrange
            const { procedureId, userId } =
                await createMigratedProcedure("Saves");
            const input = buildEnrichInput(procedureId);

            // Act
            const result = await enrichMigratedProcedureBasicDataAction(input);

            // Assert
            expectSuccessResult(result);
            const row = await findProcedure(procedureId);
            expect(row.concessionName).toBe(input.concessionName);
            expect(row.estimatedValueEur?.toNumber()).toBe(
                input.estimatedValueEur,
            );
            expect(row.submissionDeadline).toEqual(input.submissionDeadline);
            expect(row.basicDataEnrichedAt).not.toBeNull();
            expect(row.status).toBe(ProcedureStatus.Open);
            const logEntry =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.migratedProcedureBasicDataEnriched,
                        contextKey: "procedureId",
                        contextValue: procedureId,
                    },
                );
            expect(logEntry?.createdByUserId).toBe(userId);
            expect(logEntry?.context).toEqual({ procedureId });
        });

        it.each([ProcedureStatus.Open, ProcedureStatus.Suspended])(
            "keeps the past deadline of a %s procedure",
            async (status) => {
                // Arrange
                const { procedureId } = await createMigratedProcedure(
                    `Keep ${status}`,
                    { status },
                );
                const input = buildEnrichInput(procedureId, {
                    submissionDeadline: pastDeadline,
                });

                // Act
                const result =
                    await enrichMigratedProcedureBasicDataAction(input);

                // Assert
                expectSuccessResult(result);
                const row = await findProcedure(procedureId);
                expect(row.submissionDeadline).toEqual(pastDeadline);
                expect(row.basicDataEnrichedAt).not.toBeNull();
                expect(row.status).toBe(status);
            },
        );

        it("corrects the past deadline of a suspended procedure", async () => {
            // Arrange
            const { procedureId } = await createMigratedProcedure("Correct", {
                status: ProcedureStatus.Suspended,
            });
            const input = buildEnrichInput(procedureId);

            // Act
            const result = await enrichMigratedProcedureBasicDataAction(input);

            // Assert
            expectSuccessResult(result);
            const row = await findProcedure(procedureId);
            expect(row.submissionDeadline).toEqual(input.submissionDeadline);
            expect(row.basicDataEnrichedAt).not.toBeNull();
            expect(row.status).toBe(ProcedureStatus.Suspended);
        });
    });

    describe("failure", () => {
        it("refuses a second save of an enriched procedure", async () => {
            // Arrange
            const { procedureId } = await createMigratedProcedure("Twice");
            const firstInput = buildEnrichInput(procedureId);
            expectSuccessResult(
                await enrichMigratedProcedureBasicDataAction(firstInput),
            );
            const { basicDataEnrichedAt } = await findProcedure(procedureId);

            // Act
            const result = await enrichMigratedProcedureBasicDataAction(
                buildEnrichInput(procedureId),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.notAwaitingEnrichment,
            );
            const row = await findProcedure(procedureId);
            expect(row.concessionName).toBe(firstInput.concessionName);
            expect(row.basicDataEnrichedAt).toEqual(basicDataEnrichedAt);
        });

        it("refuses a save that waited on a concurrent enrichment of the same procedure", async () => {
            // Arrange
            const { procedureId } = await createMigratedProcedure("Concurrent");
            const firstInput = buildEnrichInput(procedureId);
            const heldEnrichment = await openHeldTransaction(() =>
                enrichMigratedProcedureBasicDataAction(firstInput),
            );

            // Act
            const competingEnrichment = enrichMigratedProcedureBasicDataAction(
                buildEnrichInput(procedureId),
            );
            const competitorWaitsOnLock = await waitForLockWaiter();
            await heldEnrichment.commit();
            const result = await competingEnrichment;

            // Assert
            expect(competitorWaitsOnLock).toBe(true);
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.notAwaitingEnrichment,
            );
            const row = await findProcedure(procedureId);
            expect(row.concessionName).toBe(firstInput.concessionName);
        });

        it("refuses an open procedure created in the registry", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName("Enrich Native Municipality"),
                concedentName: uniqueName("Enrich Native Concedent"),
            });
            const { procedureId } = await createProcedureForOfficer({
                concessionName: uniqueName("Native Open Concession"),
            });
            await procedureTestingRepository.markOpenForSubmission(procedureId);

            // Act
            const result = await enrichMigratedProcedureBasicDataAction(
                buildEnrichInput(procedureId),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.notAwaitingEnrichment,
            );
            const row = await findProcedure(procedureId);
            expect(row.basicDataEnrichedAt).toBeNull();
        });

        it("persists nothing when the basic data is incomplete", async () => {
            // Arrange
            const { procedureId } = await createMigratedProcedure("Invalid");
            const { concessionName } = await findProcedure(procedureId);
            const input = buildEnrichInput(procedureId, {
                estimatedValueEur: null,
            });

            // Act
            const result = await enrichMigratedProcedureBasicDataAction(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["estimatedValueEur"]],
            });
            const row = await findProcedure(procedureId);
            expect(row.concessionName).toBe(concessionName);
            expect(row.basicDataEnrichedAt).toBeNull();
            const logEntry =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.migratedProcedureBasicDataEnriched,
                        contextKey: "procedureId",
                        contextValue: procedureId,
                    },
                );
            expect(logEntry).toBeNull();
        });

        it("forbids an officer of another concedent", async () => {
            // Arrange
            const { procedureId } = await createMigratedProcedure("Forbidden");
            await createConcedentOfficer({
                organizationName: uniqueName("Enrich Foreign Municipality"),
                concedentName: uniqueName("Enrich Foreign Concedent"),
            });

            // Act & Assert
            await expect(
                enrichMigratedProcedureBasicDataAction(
                    buildEnrichInput(procedureId),
                ),
            ).rejects.toThrow();
            const row = await findProcedure(procedureId);
            expect(row.basicDataEnrichedAt).toBeNull();
        });
    });
});
