import { describe, expect, it } from "vitest";

import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { createUuid } from "@/building-blocks/domain/ids";
import { prisma } from "@/building-blocks/infrastructure/database";
import { ProcedureCompletedEvent } from "@/modules/procedures/contract";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import {
    createCompletedProcedure,
    stampMigratedEstimatedValueBgn,
} from "@/tests/integration/completed-procedure-initial-data-factory";
import { renameConcedentProfile } from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { concessionsDomainEventHandlers } from "../../../../domain-event-handlers";
import { CreateConcessionFromProcedure } from "../../application/domain-event-handlers/create-concession-from-procedure";
import { ConcessionStatus } from "../../domain/concession-status";
import { ConcessionSubjectType } from "../../domain/concession-subject-type";
import { concessionRepository } from "../../infrastructure/concession-repository";

describe("CreateConcessionFromProcedure", { timeout: 120_000 }, () => {
    describe("success", () => {
        it("creates one draft ЗК concession carrying every field the completed procedure seeds", async () => {
            // Arrange
            const procedure = await createCompletedProcedure({
                namePrefix: "ConcFromProc Seeded",
                isAboveEuropeanThreshold: true,
            });
            const { basicData, awardedParticipant } = procedure;

            // Act
            await CreateConcessionFromProcedure.handle(
                ProcedureCompletedEvent.create({
                    procedureId: procedure.procedureId,
                }),
            );

            // Assert
            const concessionCount = await prisma.concession.count({
                where: { procedureId: procedure.procedureId },
            });
            expect(concessionCount).toBe(1);

            const concession = await concessionRepository.findByProcedureId(
                procedure.procedureId,
            );
            expect(concession?.law).toBe(ConcessionLaw.Zk);
            expect(concession?.status).toBe(ConcessionStatus.Draft);
            expect(concession?.concedentOrganizationId).toBe(
                procedure.organizationId,
            );
            expect(concession?.procedurePublicationNumber).toBe(
                procedure.procedurePublicationNumber,
            );
            expect(concession?.publicationNumber).toBeNull();
            expect(concession?.concessionName).toBe(procedure.concessionName);
            expect(concession?.isAboveEuropeanThreshold).toBe(
                procedure.isAboveEuropeanThreshold,
            );
            expect(concession?.concessionSubjectType).toBe(
                ConcessionSubjectType.Services,
            );
            expect(concession?.servicesSubTypes).toEqual(
                basicData.servicesSubTypes,
            );
            expect(concession?.constructionSubTypes).toEqual([]);
            expect(concession?.subjectShortDescription).toBe(
                basicData.subjectShortDescription,
            );
            expect(concession?.placesOfPerformance).toEqual([
                {
                    settlement: basicData.objectSettlement,
                    municipality: basicData.objectMunicipality,
                    nutsCode: basicData.objectNutsCode,
                },
            ]);
            expect(concession?.objectShortDescription).toBe(
                basicData.objectShortDescription,
            );
            expect(concession?.concessionTerritory).toBe(
                basicData.concessionTerritory,
            );
            expect(concession?.economicActivities).toEqual([
                {
                    key: expect.any(String),
                    description: basicData.businessActivities[0]?.description,
                },
            ]);
            expect(concession?.geoLat).toBe(basicData.geoLat);
            expect(concession?.geoLng).toBe(basicData.geoLng);
            expect(concession?.euFundedProject).toBe(basicData.euFunded);
            expect(concession?.euProjectInformation).toBe(
                basicData.euProjectInfo,
            );
            expect(concession?.concessionaireName).toBe(
                awardedParticipant.name,
            );
            expect(concession?.concessionaireRegistrationData).toBe(
                awardedParticipant.registrationData,
            );
            expect(concession?.concessionaireNationality).toBe(
                awardedParticipant.nationality,
            );
            expect(concession?.concessionaireIsGroup).toBe(false);
            expect(concession?.concessionaireGroupMembers).toEqual([]);
            expect(concession?.concessionaireGroupRepresentative).toBeNull();
            expect(concession?.contractValueEur).toBe(
                procedure.concessionValueEur,
            );
            expect(concession?.contractDurationMonths).toBe(
                basicData.maxDurationMonths,
            );
            expect(concession?.contractSignedOn).toBeNull();
            expect(concession?.contractStartsOn).toBeNull();
            expect(concession?.jointConcedentOrganizationIds).toEqual([]);

            // The mint is attributed to the operator who completed the
            // procedure, the same way the amendment merge is attributed to its
            // submitter.
            const logEntry =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.createConcession,
                        contextKey: "procedureId",
                        contextValue: procedure.procedureId,
                    },
                );
            expect(logEntry?.moduleType).toBe(
                applicationLogModuleType.concession,
            );
            expect(logEntry?.createdByUserId).toBe(procedure.employeeUserId);
            expect(logEntry?.context).toEqual({
                concessionId: concession?.id,
                procedureId: procedure.procedureId,
            });
        });

        it("copies the awarded group and the joint concedents of a joint procedure", async () => {
            // Arrange
            const procedure = await createCompletedProcedure({
                namePrefix: "ConcFromProc Joint",
                isJointProcedure: true,
                concessionaireIsGroup: true,
            });
            const { awardedParticipant } = procedure;

            // Act
            await CreateConcessionFromProcedure.handle(
                ProcedureCompletedEvent.create({
                    procedureId: procedure.procedureId,
                }),
            );

            // Assert
            const concession = await concessionRepository.findByProcedureId(
                procedure.procedureId,
            );
            expect(concession?.jointConcedentOrganizationIds).toEqual(
                procedure.jointConcedentOrganizationIds,
            );
            expect(concession?.isJointConcession).toBe(true);
            expect(concession?.concessionaireIsGroup).toBe(true);
            expect(concession?.concessionaireGroupMembers).toEqual(
                awardedParticipant.groupMembers,
            );
            expect(concession?.concessionaireGroupRepresentative).toBe(
                awardedParticipant.groupRepresentative,
            );
        });

        it("starts the concession with the names its procedure was run under, not the renamed profiles'", async () => {
            // Arrange
            const procedure = await createCompletedProcedure({
                namePrefix: "ConcFromProc Snapshot",
                isJointProcedure: true,
            });
            const procedureNames = await prisma.procedure.findUniqueOrThrow({
                where: { id: procedure.procedureId },
                select: {
                    concedentName: true,
                    jointConcedents: {
                        select: { organizationId: true, concedentName: true },
                        orderBy: { position: "asc" },
                    },
                },
            });
            await renameConcedentProfile({
                organizationId: procedure.organizationId,
                concedentName: uniqueName("Renamed Primary After Completion"),
            });

            // Act
            await CreateConcessionFromProcedure.handle(
                ProcedureCompletedEvent.create({
                    procedureId: procedure.procedureId,
                }),
            );

            // Assert
            const concession = await concessionRepository.findByProcedureId(
                procedure.procedureId,
            );
            expect(concession?.concedentName).toBe(
                procedureNames.concedentName,
            );
            expect(concession?.jointConcedents).toEqual(
                procedureNames.jointConcedents,
            );
        });

        it("creates the concession of a migrated completed procedure without its BGN original", async () => {
            // Arrange
            const procedure = await createCompletedProcedure({
                namePrefix: "ConcFromProc Bgn",
            });
            await stampMigratedEstimatedValueBgn(
                procedure.procedureId,
                1_000_000,
            );

            // Act
            await CreateConcessionFromProcedure.handle(
                ProcedureCompletedEvent.create({
                    procedureId: procedure.procedureId,
                }),
            );

            // Assert
            const concession = await concessionRepository.findByProcedureId(
                procedure.procedureId,
            );
            expect(concession?.estimatedValueEur).toBe(
                procedure.basicData.estimatedValueEur,
            );
            expect(concession?.estimatedValueBgn).toBeNull();
            expect(concession?.contractValueBgn).toBeNull();
        });

        it("leaves the single concession untouched when the completion is redelivered", async () => {
            // Arrange
            const procedure = await createCompletedProcedure({
                namePrefix: "ConcFromProc Redeliver",
            });
            const event = ProcedureCompletedEvent.create({
                procedureId: procedure.procedureId,
            });
            await CreateConcessionFromProcedure.handle(event);
            const created = await concessionRepository.findByProcedureId(
                procedure.procedureId,
            );

            // Act
            await CreateConcessionFromProcedure.handle(event);

            // Assert
            const concessionCount = await prisma.concession.count({
                where: { procedureId: procedure.procedureId },
            });
            expect(concessionCount).toBe(1);
            const persisted = await concessionRepository.findByProcedureId(
                procedure.procedureId,
            );
            expect(persisted?.id).toBe(created?.id);
            expect(
                await applicationLogTestingRepository.countByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.createConcession,
                        contextKey: "procedureId",
                        contextValue: procedure.procedureId,
                    },
                ),
            ).toBe(1);
        });
    });

    describe("failure", () => {
        it("rejects a completion whose procedure has no data to seed a concession from", async () => {
            // Arrange
            const procedureId = createUuid();

            // Act & Assert
            await expect(
                CreateConcessionFromProcedure.handle(
                    ProcedureCompletedEvent.create({ procedureId }),
                ),
            ).rejects.toThrow(
                `Procedure ${procedureId} completed without data to seed a concession from.`,
            );
            const concessionCount = await prisma.concession.count({
                where: { procedureId },
            });
            expect(concessionCount).toBe(0);
        });
    });
});

describe("concessionsDomainEventHandlers", () => {
    describe("success", () => {
        it("registers CreateConcessionFromProcedure for ProcedureCompletedEvent", () => {
            // Act
            const registered = concessionsDomainEventHandlers.find(
                (handler) =>
                    handler.name === CreateConcessionFromProcedure.name,
            );

            // Assert
            expect(registered).toBe(CreateConcessionFromProcedure);
            expect(registered?.eventType).toBe(ProcedureCompletedEvent.type);
        });
    });
});
