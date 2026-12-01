import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    municipalities,
    nutsCodes,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import { failureKind } from "@/building-blocks/domain/result";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    createConcessionOfficer,
    createProcedureBornConcession,
    createSpecialLawConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { updateConcessionBasicDataUseCase } from "../../application/update-concession-basic-data/update-concession-basic-data";
import { updateConcessionBasicDataAction } from "../../application/update-concession-basic-data/update-concession-basic-data.action";
import type { UpdateConcessionBasicDataFormInput } from "../../application/update-concession-basic-data/update-concession-basic-data.validation";
import { AwardedParticipantRank } from "../../domain/awarded-participant-rank";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionRepository } from "../../infrastructure/concession-repository";

const seededSettlement = settlements.all[0];
const objectSettlement = seededSettlement.id;
const objectMunicipality = seededSettlement.municipalityId;
const objectNutsCode = nutsCodes.all[0].id;

const concessionName = "Концесия за морски плаж Централен";
const subjectShortDescription =
    "Предоставяне на концесия за услуга върху морски плаж, включително поддържане и охрана.";
const objectShortDescription =
    "Морски плаж с прилежаща територия и достъп до брега.";
const concessionTerritory = "Поземлен имот с площ 12 500 кв. м";
const concessionaireName = "Морски плажове ЕООД";
const concessionaireRegistrationData = "ЕИК 205123456";
const concessionaireNationality = "BGR";
const geoLat = 42.5;
const geoLng = 27.47;
const awardDecisionNumber = "РД-02-14-1120";
const awardDecisionDate = new Date("2026-02-20T00:00:00.000Z");
const estimatedValueEur = 1_400_000;
const economicActivities = [
    {
        key: createUuid(),
        description: "Извършване на търговска дейност с обекта на концесията",
    },
];

const contractValueEur = 1_250_000.5;
const rejectedContractValueEur = 990_000.25;
const contractSignedOn = new Date("2026-03-10T00:00:00.000Z");
const contractStartsOn = new Date("2026-04-01T00:00:00.000Z");
const contractDurationMonths = 120;

// One autosave, as the form sends it: a single flat request carrying every field
// the author owns, under every law. A fresh draft answers most of it as empty, so
// the default is the empty request and each test states only what it fills.
function buildRequest(
    concessionId: string,
    overrides: Partial<UpdateConcessionBasicDataFormInput> = {},
): UpdateConcessionBasicDataFormInput {
    return {
        concessionId,
        contractValueEur: null,
        contractSignedOn: null,
        contractStartsOn: null,
        contractDurationMonths: null,
        concessionName,
        concedentName: "Кмет на община Тестово",
        jointConcedentNames: [],
        subjectShortDescription: null,
        objectShortDescription: null,
        concessionTerritory: null,
        placesOfPerformance: [],
        geoLat: null,
        geoLng: null,
        awardDecisionNumber: null,
        awardDecisionDate: null,
        awardedParticipantRank: null,
        awardedParticipantRankOtherExplanation: null,
        mainCpvCode: null,
        additionalCpvCodes: [],
        estimatedValueEur: null,
        worksVolume: null,
        services: [],
        economicActivities: [],
        investmentProgramAmountEur: null,
        minimumConcessionRemunerationEur: null,
        concessionPaymentsEur: null,
        euFundedProject: null,
        euProjectInformation: null,
        concessionaireName: null,
        concessionaireRegistrationData: null,
        concessionaireNationality: null,
        concessionaireIsGroup: null,
        concessionaireGroupMembers: null,
        concessionaireGroupRepresentative: null,
        ...overrides,
    };
}

// Everything the publish gate requires, so a draft filled with it can leave
// Draft.
function completeAnswers(): Partial<UpdateConcessionBasicDataFormInput> {
    return {
        contractValueEur,
        contractSignedOn,
        contractStartsOn,
        contractDurationMonths,
        subjectShortDescription,
        objectShortDescription,
        concessionTerritory,
        placesOfPerformance: [
            {
                settlement: objectSettlement,
                municipality: objectMunicipality,
                nutsCode: objectNutsCode,
            },
        ],
        geoLat,
        geoLng,
        awardDecisionNumber,
        awardDecisionDate,
        awardedParticipantRank: AwardedParticipantRank.FirstRanked,
        estimatedValueEur,
        economicActivities,
        euFundedProject: false,
        concessionaireName,
        concessionaireRegistrationData,
        concessionaireNationality,
        concessionaireIsGroup: false,
    };
}

async function createSpecialLawDraft(): Promise<{
    readonly concessionId: string;
}> {
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName("Update Municipality"),
        concedentName: uniqueName("Update Beaches Concedent"),
    });

    return createSpecialLawConcession({
        concedentOrganizationId: organizationId,
        concessionName: uniqueName("Концесия за морски плаж"),
    });
}

async function createProcedureBornDraft(): Promise<{
    readonly concessionId: string;
}> {
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName("Update Zk Municipality"),
        concedentName: uniqueName("Update Zk Concedent"),
    });

    return createProcedureBornConcession({
        concedentOrganizationId: organizationId,
        isAboveEuropeanThreshold: false,
        concessionName: uniqueName("Концесия от процедура"),
    });
}

describe("updateConcessionBasicDataAction", () => {
    describe("success", () => {
        it("round-trips a single provided field and leaves the rest unset", async () => {
            // Arrange
            const { concessionId } = await createProcedureBornDraft();

            // Act
            const result = await updateConcessionBasicDataAction(
                buildRequest(concessionId, { contractValueEur }),
            );

            // Assert
            expectSuccessResult(result);
            const persisted = await concessionRepository.findById(concessionId);
            expect(persisted?.contractValueEur).toBe(contractValueEur);
            expect(persisted?.contractSignedOn).toBeNull();
            expect(persisted?.contractStartsOn).toBeNull();
            expect(persisted?.contractDurationMonths).toBeNull();
            expect(persisted?.subjectShortDescription).toBeNull();
            expect(persisted?.placesOfPerformance).toEqual([]);
        });

        it("stores dates sent as Sofia midnights on the days they were picked", async () => {
            // Arrange
            const { concessionId } = await createProcedureBornDraft();
            const signedOnSofiaMidnight = new Date("2026-03-09T22:00:00.000Z");
            const startsOnSofiaMidnight = new Date("2026-03-31T21:00:00.000Z");
            const decisionSofiaMidnight = new Date("2026-02-19T22:00:00.000Z");

            // Act
            const result = await updateConcessionBasicDataAction(
                buildRequest(concessionId, {
                    contractSignedOn: signedOnSofiaMidnight,
                    contractStartsOn: startsOnSofiaMidnight,
                    awardDecisionDate: decisionSofiaMidnight,
                }),
            );

            // Assert
            expectSuccessResult(result);
            const persisted = await concessionRepository.findById(concessionId);
            expect(persisted?.contractSignedOn).toEqual(contractSignedOn);
            expect(persisted?.contractStartsOn).toEqual(contractStartsOn);
            expect(persisted?.awardDecisionDate).toEqual(awardDecisionDate);
        });

        // The lock that used to refuse this is gone: a ЗК concession starts out
        // holding what its procedure said, and from then on the register's entry
        // is the register's own record. Its amendment notice reports these very
        // fields, so an author who cannot edit them cannot announce a change to
        // them either (docs/adr/0013-concession-amendment-publication-forms.md).
        it("records every field on a concession born from a procedure", async () => {
            // Arrange
            const { concessionId } = await createProcedureBornDraft();

            // Act
            const result = await updateConcessionBasicDataAction(
                buildRequest(concessionId, completeAnswers()),
            );

            // Assert
            expectSuccessResult(result);
            const persisted = await concessionRepository.findById(concessionId);
            expect(persisted?.concessionName).toBe(concessionName);
            expect(persisted?.concessionTerritory).toBe(concessionTerritory);
            expect(persisted?.concessionaireName).toBe(concessionaireName);
            expect(persisted?.contractValueEur).toBe(contractValueEur);
            expect(persisted?.contractDurationMonths).toBe(
                contractDurationMonths,
            );
        });
    });

    describe("failure", () => {
        // A special-law register holds only the name and the point on the map;
        // the rest is stated in the law's publication form, so the wide update
        // must never reach its hidden columns
        // (docs/adr/0037-special-law-concession-basic-data-reduction.md).
        it("refuses a special-law concession and persists none of its hidden fields", async () => {
            // Arrange
            const { concessionId } = await createSpecialLawDraft();

            // Act
            const result = await updateConcessionBasicDataAction(
                buildRequest(concessionId, completeAnswers()),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors
                    .specialLawConcessionRequiresDedicatedUpdate,
            );
            const persisted = await concessionRepository.findById(concessionId);
            expect(persisted?.subjectShortDescription).toBeNull();
            expect(persisted?.placesOfPerformance).toEqual([]);
            expect(persisted?.concessionTerritory).toBeNull();
            expect(persisted?.geoLat).toBeNull();
            expect(persisted?.concessionaireName).toBeNull();
            expect(persisted?.contractValueEur).toBeNull();
        });

        it("rejects a contract term beyond the 420-month bound and persists nothing", async () => {
            // Arrange
            const { concessionId } = await createProcedureBornDraft();
            const tooLongTerm = 421;

            // Act
            const result = await updateConcessionBasicDataAction(
                buildRequest(concessionId, {
                    contractValueEur,
                    contractSignedOn,
                    contractStartsOn,
                    contractDurationMonths: tooLongTerm,
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["contractDurationMonths"]],
            });
            const persisted = await concessionRepository.findById(concessionId);
            expect(persisted?.contractDurationMonths).toBeNull();
        });

        it("rejects a settlement outside the selected municipality and persists nothing", async () => {
            // Arrange
            const { concessionId } = await createProcedureBornDraft();
            const foreignMunicipality = municipalities.all.find(
                (municipality) => municipality.id !== objectMunicipality,
            );
            if (!foreignMunicipality) {
                throw new Error(
                    "Expected the nomenclatures to include a second municipality.",
                );
            }

            // Act
            const result = await updateConcessionBasicDataAction(
                buildRequest(concessionId, {
                    ...completeAnswers(),
                    placesOfPerformance: [
                        {
                            settlement: objectSettlement,
                            municipality: foreignMunicipality.id,
                            nutsCode: objectNutsCode,
                        },
                    ],
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["placesOfPerformance", "0", "settlement"]],
            });
            const persisted = await concessionRepository.findById(concessionId);
            expect(persisted?.placesOfPerformance).toEqual([]);
        });

        it("refuses a concession that has left draft for publication and persists nothing", async () => {
            // Arrange
            const { concessionId } = await createProcedureBornDraft();
            expectSuccessResult(
                await updateConcessionBasicDataAction(
                    buildRequest(concessionId, completeAnswers()),
                ),
            );
            await prisma.concession.update({
                where: { id: concessionId },
                data: { status: ConcessionStatus.PendingPublication },
            });

            // Act
            const result = await updateConcessionBasicDataAction(
                buildRequest(concessionId, {
                    contractValueEur: rejectedContractValueEur,
                }),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const persisted = await concessionRepository.findById(concessionId);
            expect(persisted?.status).toBe(ConcessionStatus.PendingPublication);
            expect(persisted?.contractValueEur).toBe(contractValueEur);
            expect(persisted?.contractDurationMonths).toBe(
                contractDurationMonths,
            );
        });

        // The conditional write the use case stands on, exercised directly: a
        // concurrent delete is the change it exists to catch, and it can only be
        // observed by moving the row between the caller's read and its write.
        it("refuses the write when the loaded draft was deleted before it applied", async () => {
            // Arrange
            const { concessionId } = await createProcedureBornDraft();
            const original = await concessionRepository.findById(concessionId);
            if (!original) {
                throw new Error("Expected the seeded draft to exist.");
            }
            await prisma.concession.update({
                where: { id: concessionId },
                data: {
                    status: ConcessionStatus.Deleted,
                    deletedAt: new Date(),
                },
            });

            // Act
            const result = await updateConcessionBasicDataUseCase(
                original,
                buildRequest(concessionId, { contractValueEur }),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const stillDeleted =
                await concessionRepository.findById(concessionId);
            expect(stillDeleted?.status).toBe(ConcessionStatus.Deleted);
            expect(stillDeleted?.deletedAt).not.toBeNull();
        });

        it("refuses an officer of another concedent and persists nothing", async () => {
            // Arrange
            const { concessionId } = await createProcedureBornDraft();
            await createConcessionOfficer({
                organizationName: uniqueName("Update Foreign Municipality"),
                concedentName: uniqueName("Update Foreign Concedent"),
            });

            // Act & Assert
            await expect(
                updateConcessionBasicDataAction(
                    buildRequest(concessionId, { contractValueEur }),
                ),
            ).rejects.toThrow();
            const persisted = await concessionRepository.findById(concessionId);
            expect(persisted?.contractValueEur).toBeNull();
        });
    });
});
