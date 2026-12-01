import { describe, expect, it } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    executeInTransaction,
    prisma,
} from "@/building-blocks/infrastructure/database";
import { expectSuccessResult } from "@/tests/default-assertions";
import { createOriginProcedure } from "@/tests/integration/origin-procedure-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    buildConcessionBasicDataInput,
    completeSpecialLawConcessionData,
    createConcessionAmendment,
    createConcessionOfficer,
    createOfficerWithSpecialLawConcession,
    createProcedureBornConcession,
    createSpecialLawConcession,
    forceOpenConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import {
    Concession,
    type CreateConcessionFromProcedureInput,
} from "../../domain/concession";
import { ConcessionStatus } from "../../domain/concession-status";
import { ConcessionSubjectType } from "../../domain/concession-subject-type";
import { concessionRepository } from "../../infrastructure/concession-repository";
import { concessionTestingRepository } from "./concession-testing-repository";

async function loadConcession(concessionId: string): Promise<Concession> {
    const concession = await concessionRepository.findById(concessionId);

    if (!concession) {
        throw new Error(`Expected concession ${concessionId} to be persisted.`);
    }

    return concession;
}

const contractValueBgn = 2_000_000;

async function createOwnedZpbConcession(label: string): Promise<string> {
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName(`${label} Municipality`),
        concedentName: uniqueName(`${label} Concedent`),
    });
    const { concessionId } = await createSpecialLawConcession({
        concedentOrganizationId: organizationId,
        law: ConcessionLaw.Zpb,
    });

    return concessionId;
}

function buildProcedureSeed(
    overrides: Pick<
        CreateConcessionFromProcedureInput,
        "concedentOrganizationId" | "procedureId"
    > &
        Partial<CreateConcessionFromProcedureInput>,
): CreateConcessionFromProcedureInput {
    return {
        procedurePublicationNumber: "1127-371/11.07.2025",
        concessionName: uniqueName("Концесия за услуга"),
        isAboveEuropeanThreshold: true,
        concessionSubjectType: ConcessionSubjectType.Services,
        constructionSubTypes: [],
        servicesSubTypes: ["BUSINESS"],
        subjectShortDescription: null,
        placesOfPerformance: [],
        businessActivities: [],
        awardDecisionNumber: null,
        awardDecisionDate: null,
        awardedParticipantRank: null,
        mainCpvCode: null,
        additionalCpvCodes: [],
        estimatedValueEur: null,
        services: [],
        euFundedProject: null,
        euProjectInformation: null,
        objectShortDescription: null,
        concessionTerritory: null,
        geoLat: null,
        geoLng: null,
        concessionaireName: "Морски плажове ЕООД",
        concessionaireRegistrationData: "ЕИК 205123457",
        concessionaireNationality: "BGR",
        concessionaireIsGroup: false,
        concessionaireGroupMembers: [],
        concessionaireGroupRepresentative: null,
        contractValueEur: null,
        contractDurationMonths: 120,
        concedentName: "Кмет на община Тестово",
        jointConcedents: [],
        ...overrides,
    };
}

describe("concessionRepository", () => {
    describe("success", () => {
        it("round-trips a procedure-born concession with its money and group data", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Riverside Municipality"),
                concedentName: uniqueName("Riverside Concedent"),
            });
            const procedureId = await createOriginProcedure();
            const contractValueEur = 1_250_000.5;
            const groupMembers = [
                { name: "Партньор ЕООД", registrationData: "ЕИК 205123456" },
            ];
            const createResult = Concession.createFromProcedure(
                buildProcedureSeed({
                    concedentOrganizationId: organizationId,
                    procedureId,
                    concessionaireIsGroup: true,
                    concessionaireGroupMembers: groupMembers,
                    concessionaireGroupRepresentative: "Морски плажове ЕООД",
                    contractValueEur,
                }),
            );
            expectSuccessResult(createResult);

            // Act
            await executeInTransaction(() =>
                concessionRepository.create(createResult.value.concession),
            );
            const persisted =
                await concessionRepository.findByProcedureId(procedureId);

            // Assert
            expect(persisted?.id).toBe(createResult.value.concession.id);
            expect(persisted?.law).toBe(ConcessionLaw.Zk);
            expect(persisted?.status).toBe(ConcessionStatus.Draft);
            expect(persisted?.isAboveEuropeanThreshold).toBe(true);
            expect(persisted?.concessionSubjectType).toBe(
                ConcessionSubjectType.Services,
            );
            expect(persisted?.contractValueEur).toBe(contractValueEur);
            expect(persisted?.concessionaireGroupMembers).toEqual(groupMembers);
        });

        it("persists the subject chosen on a draft migrated without its legacy procedure subject", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Hillside Municipality"),
                concedentName: uniqueName("Hillside Concedent"),
            });
            const procedureId = await createOriginProcedure();
            const createResult = Concession.createFromProcedure(
                buildProcedureSeed({
                    concedentOrganizationId: organizationId,
                    procedureId,
                }),
            );
            expectSuccessResult(createResult);
            const concessionId = createResult.value.concession.id;
            const servicesSubTypes = ["business"];
            await executeInTransaction(() =>
                concessionRepository.create(createResult.value.concession),
            );
            await concessionTestingRepository.stampMigratedWithoutLegacyProcedureSubject(
                concessionId,
            );

            // Act
            const created = await loadConcession(concessionId);
            const storedSubjectType = created.concessionSubjectType;
            const storedHasLegacyProcedureSubject =
                created.hasLegacyProcedureSubject;
            expectSuccessResult(
                created.updateConcessionBasicData(
                    buildConcessionBasicDataInput(created, {
                        subject: {
                            concessionSubjectType:
                                ConcessionSubjectType.Services,
                            constructionSubTypes: [],
                            servicesSubTypes,
                        },
                    }),
                ),
            );
            await executeInTransaction(() =>
                concessionRepository.update(created),
            );
            const persisted = await loadConcession(concessionId);

            // Assert
            expect(storedSubjectType).toBeNull();
            expect(storedHasLegacyProcedureSubject).toBe(true);
            expect(persisted.concessionSubjectType).toBe(
                ConcessionSubjectType.Services,
            );
            expect(persisted.servicesSubTypes).toEqual(servicesSubTypes);
        });

        it("reads back a concession migrated as terminated without a termination date", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Riverside Municipality"),
                concedentName: uniqueName("Riverside Concedent"),
            });
            const { concessionId } = await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                law: ConcessionLaw.Zpb,
            });
            await concessionTestingRepository.stampTerminatedWithoutDate(
                concessionId,
                true,
            );

            // Act
            const persisted = await loadConcession(concessionId);

            // Assert
            expect(persisted.status).toBe(ConcessionStatus.Terminated);
            expect(persisted.isMigrated).toBe(true);
            expect(persisted.terminatedOn).toBeNull();
        });

        it("keeps every BGN original of a migrated terminated concession when it is saved", async () => {
            // Arrange
            const concessionId = await createOwnedZpbConcession("Bgn Saved");
            const bgnAmounts = {
                estimatedValueBgn: 1_000_000,
                investmentProgramAmountBgn: 100_000,
                minimumConcessionRemunerationBgn: 10_000,
                concessionPaymentsBgn: 5_000,
                contractValueBgn,
            };
            const service = {
                key: createUuid(),
                name: "Почистване на плажа",
                cpvCode: "90910000-9",
                priceEur: 5_112.92,
                priceBgn: 10_000,
            };
            await concessionTestingRepository.stampBgnAmounts(concessionId, {
                isMigrated: true,
                status: ConcessionStatus.Terminated,
                ...bgnAmounts,
                services: [service],
            });

            // Act
            const concession = await loadConcession(concessionId);
            await executeInTransaction(() =>
                concessionRepository.update(concession),
            );
            const persisted = await loadConcession(concessionId);

            // Assert
            expect(persisted.estimatedValueBgn).toBe(
                bgnAmounts.estimatedValueBgn,
            );
            expect(persisted.investmentProgramAmountBgn).toBe(
                bgnAmounts.investmentProgramAmountBgn,
            );
            expect(persisted.minimumConcessionRemunerationBgn).toBe(
                bgnAmounts.minimumConcessionRemunerationBgn,
            );
            expect(persisted.concessionPaymentsBgn).toBe(
                bgnAmounts.concessionPaymentsBgn,
            );
            expect(persisted.contractValueBgn).toBe(contractValueBgn);
            expect(persisted.services).toEqual([service]);
        });

        it("persists the contract term recorded on a ЗК draft", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Coastal Municipality"),
                concedentName: uniqueName("Coastal Concedent"),
            });
            const { concessionId } = await createProcedureBornConcession({
                concedentOrganizationId: organizationId,
                isAboveEuropeanThreshold: false,
            });
            const contractDurationMonths = 240;
            const contractSignedOn = new Date("2026-03-10T00:00:00.000Z");
            const contractStartsOn = new Date("2026-04-01T00:00:00.000Z");
            const contractValueEur = 750_000.25;

            // Act
            const concession = await loadConcession(concessionId);
            expectSuccessResult(
                concession.updateConcessionBasicData(
                    buildConcessionBasicDataInput(concession, {
                        contractValueEur,
                        contractSignedOn,
                        contractStartsOn,
                        contractDurationMonths,
                    }),
                ),
            );
            await executeInTransaction(() =>
                concessionRepository.update(concession),
            );
            const persisted = await concessionRepository.findById(concessionId);

            // Assert
            expect(persisted?.contractValueEur).toBe(contractValueEur);
            expect(persisted?.contractDurationMonths).toBe(
                contractDurationMonths,
            );
            expect(persisted?.contractEndsOn?.toISOString()).toBe(
                "2046-04-01T00:00:00.000Z",
            );
        });
    });

    describe("failure", () => {
        it("refuses a ЗК row without the procedure the law implies", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Upland Municipality"),
                concedentName: uniqueName("Upland Concedent"),
            });
            const id = createUuid();
            const actorId = createUuid();

            // Act & Assert — the CHECK constraint states `ЗК ⟺ born from a
            // procedure`, so no code path can persist the combination.
            await expect(
                prisma.$executeRaw`
                    INSERT INTO "concession" (
                        "id", "concedentOrganizationId", "law", "status",
                        "concessionName", "concessionSubjectType",
                        "constructionSubTypes", "servicesSubTypes",
                        "createdByUserId", "updatedByUserId"
                    ) VALUES (
                        ${id}::uuid, ${organizationId}::uuid, 'ZK', 'DRAFT',
                        'Концесия без процедура', 'SERVICES',
                        ARRAY[]::text[], ARRAY[]::text[],
                        ${actorId}::uuid, ${actorId}::uuid
                    )
                `,
            ).rejects.toThrow();
        });

        it("refuses a terminated concession without a termination date that was not migrated", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Meadow Municipality"),
                concedentName: uniqueName("Meadow Concedent"),
            });
            const { concessionId } = await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                law: ConcessionLaw.Zpb,
            });

            // Act & Assert
            await expect(
                concessionTestingRepository.stampTerminatedWithoutDate(
                    concessionId,
                    false,
                ),
            ).rejects.toThrow();
        });

        it("refuses a BGN original on a concession that was not migrated", async () => {
            // Arrange
            const concessionId =
                await createOwnedZpbConcession("Bgn Not Migrated");

            // Act & Assert
            await expect(
                concessionTestingRepository.stampBgnAmounts(concessionId, {
                    isMigrated: false,
                    status: ConcessionStatus.Terminated,
                    contractValueBgn,
                }),
            ).rejects.toThrow();
        });

        it("refuses a BGN original on a migrated concession that is not terminated", async () => {
            // Arrange
            const concessionId = await createOwnedZpbConcession("Bgn Open");

            // Act & Assert
            await expect(
                concessionTestingRepository.stampBgnAmounts(concessionId, {
                    isMigrated: true,
                    status: ConcessionStatus.Open,
                    contractValueBgn,
                }),
            ).rejects.toThrow();
        });

        it("refuses a BGN original on an amendment", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            await completeSpecialLawConcessionData({ concessionId });
            await forceOpenConcession({ concessionId });
            const { amendmentId } = await createConcessionAmendment({
                concessionId,
            });

            // Act & Assert
            await expect(
                concessionTestingRepository.stampBgnAmounts(amendmentId, {
                    isMigrated: true,
                    status: ConcessionStatus.Terminated,
                    contractValueBgn,
                }),
            ).rejects.toThrow();
        });

        it("refuses a special-law row that carries a procedure", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Lakeland Municipality"),
                concedentName: uniqueName("Lakeland Concedent"),
            });
            const id = createUuid();
            const actorId = createUuid();

            // Act & Assert
            await expect(
                prisma.$executeRaw`
                    INSERT INTO "concession" (
                        "id", "concedentOrganizationId", "law", "status",
                        "procedureId", "concessionName", "concessionSubjectType",
                        "constructionSubTypes", "servicesSubTypes",
                        "createdByUserId", "updatedByUserId"
                    ) VALUES (
                        ${id}::uuid, ${organizationId}::uuid, 'ZUCHK', 'DRAFT',
                        ${createUuid()}::uuid, 'Концесия за морски плаж', 'SEA_BEACH',
                        ARRAY[]::text[], ARRAY[]::text[],
                        ${actorId}::uuid, ${actorId}::uuid
                    )
                `,
            ).rejects.toThrow();
        });
    });
});
