import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import {
    ConcessionLaw,
    type SpecialConcessionLaw,
} from "@/building-blocks/domain/concession-law";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import { failureKind } from "@/building-blocks/domain/result";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import {
    createConcedent,
    fillConcedentContactDetails,
    renameConcedentProfile,
} from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { createConcessionUseCase } from "../../application/create-concession/create-concession";
import { createConcessionAction } from "../../application/create-concession/create-concession.action";
import type { CreateConcessionFormInput } from "../../application/create-concession/create-concession.validation";
import { ConcessionStatus } from "../../domain/concession-status";
import { ConcessionSubjectType } from "../../domain/concession-subject-type";
import { concessionReadOnlyRepository } from "../../infrastructure/concession-read-only-repository";
import { concessionRepository } from "../../infrastructure/concession-repository";

async function signInAsConcessionOfficer(
    namePrefix: string,
    concedentType: ConcedentType = ConcedentType.Municipal,
): Promise<{
    readonly organizationId: string;
    readonly employeeUserId: string;
}> {
    const concedent = await createConcedent({
        organizationName: uniqueName(`${namePrefix} Municipality`),
        concedentName: uniqueName(`${namePrefix} Concedent`),
        concedentType,
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedent.concedentId);

    return {
        organizationId: concedent.organizationId,
        employeeUserId: concedent.employeeUserId,
    };
}

async function findConcessionsOf(
    concedentOrganizationId: string,
): Promise<readonly { readonly id: string }[]> {
    const result = await concessionReadOnlyRepository.findAll({
        page: 1,
        pageSize: 10,
        order: "asc",
        concedentOrganizationId,
    });

    return result.items;
}

describe("createConcessionAction", () => {
    describe("success", () => {
        it.each([
            { kind: "specialLaw" as const, law: ConcessionLaw.Zuchk },
            { kind: "zkAnnex4Exception" as const },
        ])(
            "seeds a $kind concession's concedent name from the profile and keeps it after a profile rename",
            async (variant) => {
                // Arrange
                const concedentName = uniqueName("Snapshot Seaside Concedent");
                const concedent = await createConcedent({
                    organizationName: uniqueName(
                        "Snapshot Seaside Municipality",
                    ),
                    concedentName,
                    concedentType: ConcedentType.State,
                    roles: [
                        authorizationRoleNames.organizationAdministrator,
                        authorizationRoleNames.organizationOfficer,
                    ],
                    signInAsConcedent: true,
                });
                await fillConcedentContactDetails(concedent.concedentId);
                const input: CreateConcessionFormInput =
                    variant.kind === "specialLaw"
                        ? {
                              kind: "specialLaw",
                              law: variant.law,
                              concessionName: uniqueName("Концесия снимка"),
                          }
                        : {
                              kind: "zkAnnex4Exception",
                              concessionName: uniqueName("Концесия снимка"),
                              isAboveEuropeanThreshold: false,
                          };
                const result = await createConcessionAction(input);
                expectSuccessResult(result);

                // Act
                await renameConcedentProfile({
                    organizationId: concedent.organizationId,
                    concedentName: uniqueName("Renamed Seaside Concedent"),
                });

                // Assert
                const persisted = await concessionRepository.findById(
                    result.value.concessionId,
                );
                expect(persisted?.concedentName).toBe(concedentName);
            },
        );

        it.each([
            {
                law: ConcessionLaw.Zuchk,
                expectedSubjectType: ConcessionSubjectType.SeaBeach,
            },
            {
                law: ConcessionLaw.Zpb,
                expectedSubjectType: ConcessionSubjectType.UndergroundResources,
            },
            {
                law: ConcessionLaw.Zv,
                expectedSubjectType: ConcessionSubjectType.MineralWater,
            },
        ])(
            "persists a draft concession under $law with the subject its law implies",
            async ({ law, expectedSubjectType }) => {
                // Arrange
                const concessionName = uniqueName(
                    "Концесия по специален закон",
                );
                const { organizationId, employeeUserId } =
                    await signInAsConcessionOfficer(
                        "Speciallaw",
                        ConcedentType.State,
                    );

                // Act
                const result = await createConcessionAction({
                    kind: "specialLaw",
                    law,
                    concessionName,
                });

                // Assert
                expectSuccessResult(result);
                const persisted = await concessionRepository.findById(
                    result.value.concessionId,
                );
                expect(persisted?.concedentOrganizationId).toBe(organizationId);
                expect(persisted?.concessionName).toBe(concessionName);
                expect(persisted?.law).toBe(law);
                expect(persisted?.origin).toBe(ConcessionOrigin.SpecialLaw);
                expect(persisted?.concessionSubjectType).toBe(
                    expectedSubjectType,
                );
                expect(persisted?.status).toBe(ConcessionStatus.Draft);
                expect(persisted?.isAboveEuropeanThreshold).toBeNull();
                expect(persisted?.procedureId).toBeNull();
                expect(persisted?.jointConcedentOrganizationIds).toEqual([]);
                const logEntry =
                    await applicationLogTestingRepository.findByOperationAndContextValue(
                        {
                            operationType:
                                applicationLogOperationType.createConcession,
                            contextKey: "concessionId",
                            contextValue: result.value.concessionId,
                        },
                    );
                expect(logEntry?.moduleType).toBe(
                    applicationLogModuleType.concession,
                );
                expect(logEntry?.createdByUserId).toBe(employeeUserId);
                expect(logEntry?.context).toEqual({
                    concessionId: result.value.concessionId,
                    origin: ConcessionOrigin.SpecialLaw,
                });
            },
        );

        it("persists a ЗВ draft concession for a municipal concedent", async () => {
            // Arrange
            const law = ConcessionLaw.Zv;
            const { organizationId } = await signInAsConcessionOfficer(
                "Municipalzv",
                ConcedentType.Municipal,
            );

            // Act
            const result = await createConcessionAction({
                kind: "specialLaw",
                law,
                concessionName: uniqueName("Концесия за минерална вода"),
            });

            // Assert
            expectSuccessResult(result);
            const persisted = await concessionRepository.findById(
                result.value.concessionId,
            );
            expect(persisted?.concedentOrganizationId).toBe(organizationId);
            expect(persisted?.law).toBe(law);
        });

        it.each([
            { isAboveEuropeanThreshold: true },
            { isAboveEuropeanThreshold: false },
        ])(
            "persists a ЗК draft under Приложение № 4 with threshold $isAboveEuropeanThreshold, no procedure and no subject yet",
            async ({ isAboveEuropeanThreshold }) => {
                // Arrange
                const concessionName = uniqueName("Концесия по Приложение № 4");
                const { organizationId } =
                    await signInAsConcessionOfficer("Annexfour");

                // Act
                const result = await createConcessionAction({
                    kind: "zkAnnex4Exception",
                    isAboveEuropeanThreshold,
                    concessionName,
                });

                // Assert
                expectSuccessResult(result);
                const persisted = await concessionRepository.findById(
                    result.value.concessionId,
                );
                expect(persisted?.concedentOrganizationId).toBe(organizationId);
                expect(persisted?.concessionName).toBe(concessionName);
                expect(persisted?.law).toBe(ConcessionLaw.Zk);
                expect(persisted?.origin).toBe(
                    ConcessionOrigin.Annex4Exception,
                );
                expect(persisted?.isAboveEuropeanThreshold).toBe(
                    isAboveEuropeanThreshold,
                );
                expect(persisted?.procedureId).toBeNull();
                expect(persisted?.concessionSubjectType).toBeNull();
                expect(persisted?.status).toBe(ConcessionStatus.Draft);
                const logEntry =
                    await applicationLogTestingRepository.findByOperationAndContextValue(
                        {
                            operationType:
                                applicationLogOperationType.createConcession,
                            contextKey: "concessionId",
                            contextValue: result.value.concessionId,
                        },
                    );
                expect(logEntry?.context).toEqual({
                    concessionId: result.value.concessionId,
                    origin: ConcessionOrigin.Annex4Exception,
                });
            },
        );
    });

    describe("failure", () => {
        it("rejects ЗК, which only a completed procedure can produce, and persists nothing", async () => {
            // Arrange
            const { organizationId } = await signInAsConcessionOfficer("Zkfaw");

            // Act — ЗК is outside the wire contract, so reaching the action
            // with it takes a hand-crafted request.
            const result = await createConcessionAction({
                kind: "specialLaw",
                law: ConcessionLaw.Zk,
                concessionName: uniqueName("Концесия по ЗК"),
            } as unknown as CreateConcessionFormInput);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.issues?.[0]?.path).toEqual(["law"]);
            expect(await findConcessionsOf(organizationId)).toEqual([]);
        });

        it("rejects ЗК reaching the use case past the wire contract and persists nothing", async () => {
            // Arrange
            const { organizationId } =
                await signInAsConcessionOfficer("Zkusecase");

            // Act
            const result = await createConcessionUseCase({
                concedentOrganizationId: organizationId,
                kind: "specialLaw",
                law: ConcessionLaw.Zk as SpecialConcessionLaw,
                concessionName: uniqueName("Концесия по ЗК"),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(await findConcessionsOf(organizationId)).toEqual([]);
        });

        it.each([{ law: ConcessionLaw.Zuchk }, { law: ConcessionLaw.Zpb }])(
            "rejects a $law concession for a municipal concedent and persists nothing",
            async ({ law }) => {
                // Arrange
                const { organizationId } = await signInAsConcessionOfficer(
                    "Municipalstateonly",
                    ConcedentType.Municipal,
                );

                // Act
                const result = await createConcessionAction({
                    kind: "specialLaw",
                    law,
                    concessionName: uniqueName("Концесия по специален закон"),
                });

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
                expect(result.error.messageKeyword).toBe(
                    str.concessions.errors
                        .manualCreationLawUnavailableForMunicipalConcedent,
                );
                expect(await findConcessionsOf(organizationId)).toEqual([]);
            },
        );

        it("rejects a name over TED's 400 characters for a concession under Приложение № 4 above the threshold and persists nothing", async () => {
            // Arrange
            const { organizationId } =
                await signInAsConcessionOfficer("Annexlongname");
            const concessionName = "К".repeat(401);

            // Act
            const result = await createConcessionAction({
                kind: "zkAnnex4Exception",
                isAboveEuropeanThreshold: true,
                concessionName,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.issues?.[0]?.path).toEqual(["concessionName"]);
            expect(await findConcessionsOf(organizationId)).toEqual([]);
        });

        it("rejects a concession under Приложение № 4 without a threshold and persists nothing", async () => {
            // Arrange
            const { organizationId } =
                await signInAsConcessionOfficer("Annexnothreshold");

            // Act
            const result = await createConcessionAction({
                kind: "zkAnnex4Exception",
                concessionName: uniqueName("Концесия по Приложение № 4"),
            } as unknown as CreateConcessionFormInput);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(await findConcessionsOf(organizationId)).toEqual([]);
        });

        it("rejects a concedent whose contact details are not filled and persists nothing", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: uniqueName("Emptyprofile Municipality"),
                concedentName: uniqueName("Emptyprofile Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act
            const result = await createConcessionAction({
                kind: "specialLaw",
                law: ConcessionLaw.Zuchk,
                concessionName: uniqueName("Концесия за морски плаж"),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(await findConcessionsOf(concedent.organizationId)).toEqual(
                [],
            );
        });

        it("forbids an employee whose role lacks the manage permission and persists nothing", async () => {
            // Arrange
            const concedent = await createConcedent({
                organizationName: uniqueName("Noaccess Municipality"),
                concedentName: uniqueName("Noaccess Concedent"),
                roles: [authorizationRoleNames.organizationAdministrator],
                signInAsConcedent: true,
            });

            // Act & Assert
            await expect(
                createConcessionAction({
                    kind: "specialLaw",
                    law: ConcessionLaw.Zuchk,
                    concessionName: uniqueName("Концесия за морски плаж"),
                }),
            ).rejects.toThrow();
            expect(await findConcessionsOf(concedent.organizationId)).toEqual(
                [],
            );
        });
    });
});
