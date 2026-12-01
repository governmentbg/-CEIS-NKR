import { describe, expect, it } from "vitest";

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import {
    districts,
    municipalities,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    attachDraftConcessionAwardNotice,
    ConcessionStatus,
    ConcessionSubjectType,
    createConcessionOfficer,
    createMigratedConcessionWithoutNotice,
    createOriginProcedure,
    createProcedureBornConcession,
    createRegisteredConcession,
    createRegisteredSpecialLawConcessionWithStaleBasicData,
    forceOpenConcession,
    type StaleSpecialLawBasicData,
} from "@/tests/integration/public-concession-register-initial-data-factory";
import { renameConcedentProfile } from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import type {
    PublicConcessionFilterCriteria,
    PublicConcessionRegisterQuery,
} from "../../domain/public-concession-register-query";
import {
    ConcessionKind,
    PublicConcessionLaw,
    PublicConcessionStatus,
    PublicConcessionSubjectType,
} from "../../domain/public-concession-register-query";
import { publicConcessionRegisterReadOnlyRepository } from "../../infrastructure/public-concession-register-read-only-repository";

// Every case scopes its assertions to the concessions it created — the public
// register is deliberately unscoped, so it also returns rows other specs left
// behind in the shared test database.
function buildQuery(
    overrides: Partial<PublicConcessionRegisterQuery> = {},
): PublicConcessionRegisterQuery {
    return { page: 1, pageSize: 20, order: "asc", ...overrides };
}

async function findAllIds(
    criteria: PublicConcessionFilterCriteria = {},
): Promise<readonly string[]> {
    const result = await publicConcessionRegisterReadOnlyRepository.findAll(
        buildQuery({ ...criteria, pageSize: 200 }),
    );

    return result.items.map((item) => item.id);
}

const januaryFirst = new Date("2024-01-01T10:00:00.000Z");
const februaryFirst = new Date("2024-02-01T10:00:00.000Z");
const marchFirst = new Date("2024-03-01T10:00:00.000Z");

const vratsa = "VRC";
const boravan = municipalities.getByDistrictId(vratsa)[0];
const boravanSettlement = settlements.getByMunicipalityId(boravan.id)[0];

// A municipality outside Vratsa, so a district and a municipality criterion can
// be combined without one implying the other.
const otherDistrict = districts.all.find(
    (district) =>
        district.id !== vratsa &&
        municipalities.getByDistrictId(district.id).length > 0,
);
if (!otherDistrict) {
    throw new Error("The nomenclature must carry a second populated district.");
}
const otherMunicipality = municipalities.getByDistrictId(otherDistrict.id)[0];
const otherSettlement = settlements.getByMunicipalityId(
    otherMunicipality.id,
)[0];

const staleSpecialLawBasicData: StaleSpecialLawBasicData = {
    concessionaireName: uniqueName("PCR Остарял концесионер"),
    placesOfPerformance: [
        { settlement: boravanSettlement.id, municipality: boravan.id },
    ],
    contractSignedOn: februaryFirst,
    contractStartsOn: marchFirst,
    contractValueEur: 1_250_000.5,
    contractDurationMonths: 60,
    subjectShortDescription: "Остаряло описание на предмета",
    objectShortDescription: "Остаряло описание на обекта",
    concessionTerritory: "Остаряла концесионна територия",
};

async function createOfficer(label: string): Promise<string> {
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName(`PCR ${label} Org`),
        concedentName: uniqueName(`PCR ${label} Conc`),
    });

    return organizationId;
}

describe("publicConcessionRegisterReadOnlyRepository.findAll", () => {
    describe("success", () => {
        it("excludes a draft concession", async () => {
            // Arrange
            const organizationId = await createOfficer("Draft");
            const { concessionId } = await createProcedureBornConcession({
                concedentOrganizationId: organizationId,
                concessionName: uniqueName("PCR Draft Concession"),
                isAboveEuropeanThreshold: false,
            });

            // Act
            const ids = await findAllIds();

            // Assert
            expect(ids).not.toContain(concessionId);
        });

        it("excludes an opened concession whose award notice is still a draft", async () => {
            // Arrange
            const organizationId = await createOfficer("UnpublishedNotice");
            const { concessionId } = await createProcedureBornConcession({
                concedentOrganizationId: organizationId,
                concessionName: uniqueName("PCR Unpublished"),
                isAboveEuropeanThreshold: false,
            });
            await forceOpenConcession({ concessionId, sequence: 1 });
            await attachDraftConcessionAwardNotice({ concessionId });

            // Act
            const ids = await findAllIds();

            // Assert
            expect(ids).not.toContain(concessionId);
        });

        it("includes an opened concession with a published award notice", async () => {
            // Arrange
            const organizationId = await createOfficer("Opened");
            const concessionName = uniqueName("PCR Opened Concession");
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName,
                openedAt: februaryFirst,
                sequence: 1,
            });

            // Act
            const ids = await findAllIds({ concessionName });

            // Assert
            expect(ids).toEqual([concessionId]);
        });

        it("includes a terminated concession", async () => {
            // Arrange
            const organizationId = await createOfficer("Terminated");
            const concessionName = uniqueName("PCR Terminated");
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName,
                openedAt: februaryFirst,
                sequence: 1,
                status: ConcessionStatus.Terminated,
                terminatedOn: marchFirst,
            });

            // Act
            const ids = await findAllIds({ concessionName });

            // Assert
            expect(ids).toEqual([concessionId]);
        });

        it("lists a concession under Приложение № 4 above the threshold once although it publishes two award notices", async () => {
            // Arrange
            const organizationId = await createOfficer("Annex4Above");
            const concessionName = uniqueName("PCR Annex 4 Above");
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName,
                openedAt: februaryFirst,
                sequence: 1,
                isAboveEuropeanThreshold: true,
                isAnnex4Exception: true,
            });

            // Act
            const result =
                await publicConcessionRegisterReadOnlyRepository.findAll(
                    buildQuery({ concessionName }),
                );

            // Assert
            expect(result.items.map((item) => item.id)).toEqual([concessionId]);
            expect(result.total).toBe(1);
        });

        it("lists a concession under Приложение № 4 below the threshold by its Формуляр", async () => {
            // Arrange
            const organizationId = await createOfficer("Annex4Below");
            const concessionName = uniqueName("PCR Annex 4 Below");
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName,
                openedAt: februaryFirst,
                sequence: 1,
                isAboveEuropeanThreshold: false,
                isAnnex4Exception: true,
            });

            // Act
            const ids = await findAllIds({ concessionName });

            // Assert
            expect(ids).toEqual([concessionId]);
        });

        it.each([{ sortBy: undefined }, { sortBy: "concessionName" as const }])(
            "lists a migrated concession under Приложение № 4 above the threshold by its lone Формуляр (sort $sortBy)",
            async ({ sortBy }) => {
                // Arrange
                const organizationId = await createOfficer("Annex4Migrated");
                const concessionName = uniqueName("PCR Annex 4 Migrated");
                const { concessionId } = await createRegisteredConcession({
                    concedentOrganizationId: organizationId,
                    concessionName,
                    openedAt: februaryFirst,
                    sequence: 1,
                    isAboveEuropeanThreshold: false,
                    isAnnex4Exception: true,
                });
                await prisma.concession.update({
                    where: { id: concessionId },
                    data: { isMigrated: true, isAboveEuropeanThreshold: true },
                });

                // Act
                const result =
                    await publicConcessionRegisterReadOnlyRepository.findAll(
                        buildQuery({ concessionName, sortBy }),
                    );

                // Assert
                expect(result.total).toBe(1);
                expect(result.items[0]).toMatchObject({
                    id: concessionId,
                    openedAt: februaryFirst,
                });
            },
        );

        it("orders by opening date descending by default", async () => {
            // Arrange
            const organizationId = await createOfficer("Ordering");
            const marker = uniqueName("PCR Ordering");
            const { concessionId: oldest } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName: `${marker} A`,
                openedAt: januaryFirst,
                sequence: 1,
            });
            const { concessionId: newest } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName: `${marker} B`,
                openedAt: marchFirst,
                sequence: 2,
            });

            // Act
            const result =
                await publicConcessionRegisterReadOnlyRepository.findAll(
                    buildQuery({ concessionName: marker, pageSize: 200 }),
                );

            // Assert
            expect(result.items.map((item) => item.id)).toEqual([
                newest,
                oldest,
            ]);
        });

        it("orders by concession name when asked to", async () => {
            // Arrange
            const organizationId = await createOfficer("SortByName");
            const marker = uniqueName("PCR SortByName");
            const { concessionId: second } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName: `${marker} Zulu`,
                openedAt: marchFirst,
                sequence: 1,
            });
            const { concessionId: first } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName: `${marker} Alpha`,
                openedAt: januaryFirst,
                sequence: 2,
            });

            // Act
            const result =
                await publicConcessionRegisterReadOnlyRepository.findAll(
                    buildQuery({
                        concessionName: marker,
                        pageSize: 200,
                        sortBy: "concessionName",
                        order: "asc",
                    }),
                );

            // Assert
            expect(result.items.map((item) => item.id)).toEqual([
                first,
                second,
            ]);
        });

        it("matches a publication number case-insensitively and partially", async () => {
            // Arrange
            const organizationId = await createOfficer("ByNumber");
            const { concessionId, publicationNumber } =
                await createRegisteredConcession({
                    concedentOrganizationId: organizationId,
                    concessionName: uniqueName("PCR ByNumber"),
                    openedAt: februaryFirst,
                    sequence: 1,
                });

            // Act
            const ids = await findAllIds({ publicationNumber });

            // Assert
            expect(ids).toContain(concessionId);
        });

        it("matches a concessionaire by a partial name", async () => {
            // Arrange
            const organizationId = await createOfficer("ByConcessionaire");
            const concessionaireName = uniqueName("Концесионер");
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName: uniqueName("PCR ByConcessionaire"),
                openedAt: februaryFirst,
                sequence: 1,
                concessionaireName,
            });

            // Act
            const ids = await findAllIds({ concessionaireName });

            // Assert
            expect(ids).toEqual([concessionId]);
        });

        it("matches the concedent that granted the concession", async () => {
            // Arrange
            const concedentName = uniqueName("PCR ByConcedent");
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("PCR ByConcedent Org"),
                concedentName,
            });
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName: uniqueName("PCR ByConcedent Conc"),
                openedAt: februaryFirst,
                sequence: 1,
            });

            // Act
            const ids = await findAllIds({ concedentName });

            // Assert
            expect(ids).toEqual([concessionId]);
        });

        it("matches any one of several joint concedents of a joint concession", async () => {
            // Arrange
            const jointConcedentName = uniqueName("PCR JointPartner");
            const { organizationId: otherJointOrganizationId } =
                await createConcessionOfficer({
                    organizationName: uniqueName("PCR Joint Other Partner"),
                    concedentName: uniqueName("PCR JointOtherPartner"),
                });
            const { organizationId: jointOrganizationId } =
                await createConcessionOfficer({
                    organizationName: uniqueName("PCR Joint Partner"),
                    concedentName: jointConcedentName,
                });
            const organizationId = await createOfficer("JointPrimary");
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName: uniqueName("PCR Joint Concession"),
                openedAt: februaryFirst,
                sequence: 1,
                jointConcedentOrganizationIds: [
                    otherJointOrganizationId,
                    jointOrganizationId,
                ],
            });

            // Act
            const ids = await findAllIds({
                concedentName: jointConcedentName,
            });

            // Assert
            expect(ids).toEqual([concessionId]);
        });

        it("matches both the concedent name the concession states and the renamed profile name, and shows the stated one", async () => {
            // Arrange
            const statedConcedentName = uniqueName("PCR Stated Conc");
            const renamedConcedentName = uniqueName("PCR Renamed Conc");
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("PCR Renamed Org"),
                concedentName: statedConcedentName,
            });
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName: uniqueName("PCR Renamed Concession"),
                openedAt: februaryFirst,
                sequence: 1,
            });
            await renameConcedentProfile({
                organizationId,
                concedentName: renamedConcedentName,
            });

            // Act
            const [byStatedName, byRenamedName] = await Promise.all([
                publicConcessionRegisterReadOnlyRepository.findAll(
                    buildQuery({ concedentName: statedConcedentName }),
                ),
                publicConcessionRegisterReadOnlyRepository.findAll(
                    buildQuery({ concedentName: renamedConcedentName }),
                ),
            ]);

            // Assert
            for (const result of [byStatedName, byRenamedName]) {
                expect(result.items).toHaveLength(1);
                expect(result.items[0]).toMatchObject({
                    id: concessionId,
                    concedentName: statedConcedentName,
                });
            }
        });

        it("matches both a partner name the concession states and the partner's renamed profile name, and shows the stated one", async () => {
            // Arrange
            const statedPartnerName = uniqueName("PCR Stated Partner");
            const renamedPartnerName = uniqueName("PCR Renamed Partner");
            const { organizationId: partnerOrganizationId } =
                await createConcessionOfficer({
                    organizationName: uniqueName("PCR Renamed Partner Org"),
                    concedentName: statedPartnerName,
                });
            const organizationId = await createOfficer("RenamedJointPrimary");
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName: uniqueName("PCR Renamed Joint Concession"),
                openedAt: februaryFirst,
                sequence: 1,
                jointConcedentOrganizationIds: [partnerOrganizationId],
            });
            await renameConcedentProfile({
                organizationId: partnerOrganizationId,
                concedentName: renamedPartnerName,
            });

            // Act
            const [byStatedName, byRenamedName] = await Promise.all([
                publicConcessionRegisterReadOnlyRepository.findAll(
                    buildQuery({ concedentName: statedPartnerName }),
                ),
                publicConcessionRegisterReadOnlyRepository.findAll(
                    buildQuery({ concedentName: renamedPartnerName }),
                ),
            ]);

            // Assert
            for (const result of [byStatedName, byRenamedName]) {
                expect(result.items).toHaveLength(1);
                expect(result.items[0]).toMatchObject({
                    id: concessionId,
                    jointConcedentNames: [statedPartnerName],
                });
            }
        });

        it("presents a joint concession under the joint kind rather than its concedent's type", async () => {
            // Arrange
            const { organizationId: jointOrganizationId } =
                await createConcessionOfficer({
                    organizationName: uniqueName("PCR Kind Partner"),
                    concedentName: uniqueName("PCR Kind Partner"),
                });
            const organizationId = await createOfficer("Kind");
            const concessionName = uniqueName("PCR Joint Kind");
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName,
                openedAt: februaryFirst,
                sequence: 1,
                jointConcedentOrganizationIds: [jointOrganizationId],
            });

            // Act
            const asJoint = await findAllIds({
                concessionName,
                concessionKinds: [ConcessionKind.Joint],
            });
            const asMunicipal = await findAllIds({
                concessionName,
                concessionKinds: [ConcessionKind.Municipal],
            });

            // Assert
            expect(asJoint).toEqual([concessionId]);
            expect(asMunicipal).toEqual([]);
        });

        it("matches a concession by its concedent's type", async () => {
            // Arrange
            const organizationId = await createOfficer("MunicipalKind");
            const concessionName = uniqueName("PCR Municipal Kind");
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName,
                openedAt: februaryFirst,
                sequence: 1,
                concedentType: ConcedentType.Municipal,
            });

            // Act
            const ids = await findAllIds({
                concessionName,
                concessionKinds: [ConcessionKind.Municipal],
            });

            // Assert
            expect(ids).toEqual([concessionId]);
        });

        it("matches every subject a concession can carry", async () => {
            // Arrange
            const organizationId = await createOfficer("Subject");
            const concessionName = uniqueName("PCR Subject");
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName,
                openedAt: februaryFirst,
                sequence: 1,
                concessionSubjectType:
                    ConcessionSubjectType.UndergroundResources,
                law: ConcessionLaw.Zk,
            });

            // Act
            const matching = await findAllIds({
                concessionName,
                subjectTypes: [
                    PublicConcessionSubjectType.UndergroundResources,
                ],
            });
            const other = await findAllIds({
                concessionName,
                subjectTypes: [PublicConcessionSubjectType.SeaBeach],
            });

            // Assert
            expect(matching).toEqual([concessionId]);
            expect(other).toEqual([]);
        });

        it("matches a status", async () => {
            // Arrange
            const organizationId = await createOfficer("Status");
            const marker = uniqueName("PCR Status");
            const { concessionId: open } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName: `${marker} Open`,
                openedAt: februaryFirst,
                sequence: 1,
            });
            await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName: `${marker} Terminated`,
                openedAt: februaryFirst,
                sequence: 2,
                status: ConcessionStatus.Terminated,
                terminatedOn: marchFirst,
            });

            // Act
            const ids = await findAllIds({
                concessionName: marker,
                statuses: [PublicConcessionStatus.Open],
            });

            // Assert
            expect(ids).toEqual([open]);
        });

        it("matches a side of the European threshold", async () => {
            // Arrange
            const organizationId = await createOfficer("Threshold");
            const marker = uniqueName("PCR Threshold");
            const { concessionId: above } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName: `${marker} Above`,
                openedAt: februaryFirst,
                sequence: 1,
                isAboveEuropeanThreshold: true,
            });
            await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName: `${marker} Below`,
                openedAt: februaryFirst,
                sequence: 2,
                isAboveEuropeanThreshold: false,
            });

            // Act
            const ids = await findAllIds({
                concessionName: marker,
                isAboveEuropeanThreshold: true,
            });

            // Assert
            expect(ids).toEqual([above]);
        });

        it("matches concessions that do and do not cite a procedure", async () => {
            // Arrange
            const organizationId = await createOfficer("RelatedProcedure");
            const procedureId = await createOriginProcedure();
            const concessionName = uniqueName("PCR WithProcedure");
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName,
                openedAt: februaryFirst,
                sequence: 1,
                procedureId,
            });

            // Act
            const withProcedure = await findAllIds({
                concessionName,
                hasRelatedProcedure: true,
            });
            const withoutProcedure = await findAllIds({
                concessionName,
                hasRelatedProcedure: false,
            });

            // Assert
            expect(withProcedure).toEqual([concessionId]);
            expect(withoutProcedure).toEqual([]);
        });

        it("expands a district criterion into the municipalities it contains", async () => {
            // Arrange
            const organizationId = await createOfficer("District");
            const concessionName = uniqueName("PCR District");
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName,
                openedAt: februaryFirst,
                sequence: 1,
                placesOfPerformance: [
                    {
                        municipality: boravan.id,
                        settlement: boravanSettlement.id,
                    },
                ],
            });

            // Act
            const ids = await findAllIds({
                concessionName,
                districtIds: [vratsa],
            });

            // Assert
            expect(ids).toEqual([concessionId]);
        });

        it("requires a district and a municipality criterion to both hold", async () => {
            // Arrange
            const organizationId = await createOfficer("DistrictAnd");
            const concessionName = uniqueName("PCR DistrictAnd");
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName,
                openedAt: februaryFirst,
                sequence: 1,
                placesOfPerformance: [
                    {
                        municipality: boravan.id,
                        settlement: boravanSettlement.id,
                    },
                ],
            });

            // Act
            const withMatchingPair = await findAllIds({
                concessionName,
                districtIds: [vratsa],
                municipalityIds: [boravan.id],
            });
            const withConflictingPair = await findAllIds({
                concessionName,
                districtIds: [vratsa],
                municipalityIds: [otherMunicipality.id],
            });

            // Assert
            expect(withMatchingPair).toEqual([concessionId]);
            expect(withConflictingPair).toEqual([]);
        });

        it("requires a district and a settlement criterion to both hold", async () => {
            // Arrange
            const organizationId = await createOfficer("DistrictSettlement");
            const concessionName = uniqueName("PCR DistrictSettlement");
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName,
                openedAt: februaryFirst,
                sequence: 1,
                placesOfPerformance: [
                    {
                        municipality: boravan.id,
                        settlement: boravanSettlement.id,
                    },
                ],
            });

            // Act
            const withMatchingPair = await findAllIds({
                concessionName,
                districtIds: [vratsa],
                settlementIds: [boravanSettlement.id],
            });
            const withConflictingDistrict = await findAllIds({
                concessionName,
                districtIds: [otherDistrict.id],
                settlementIds: [boravanSettlement.id],
            });

            // Assert
            expect(withMatchingPair).toEqual([concessionId]);
            expect(withConflictingDistrict).toEqual([]);
        });

        it("matches a settlement directly", async () => {
            // Arrange
            const organizationId = await createOfficer("Settlement");
            const concessionName = uniqueName("PCR Settlement");
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName,
                openedAt: februaryFirst,
                sequence: 1,
                placesOfPerformance: [
                    {
                        municipality: boravan.id,
                        settlement: boravanSettlement.id,
                    },
                ],
            });

            // Act
            const ids = await findAllIds({
                concessionName,
                settlementIds: [boravanSettlement.id],
            });

            // Assert
            expect(ids).toEqual([concessionId]);
        });

        it("matches a settlement held by a place other than the primary one", async () => {
            // Arrange
            const organizationId = await createOfficer("SecondPlace");
            const concessionName = uniqueName("PCR SecondPlace");
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName,
                openedAt: februaryFirst,
                sequence: 1,
                placesOfPerformance: [
                    {
                        municipality: otherMunicipality.id,
                        settlement: otherSettlement.id,
                    },
                    {
                        municipality: boravan.id,
                        settlement: boravanSettlement.id,
                    },
                ],
            });

            // Act
            const ids = await findAllIds({
                concessionName,
                settlementIds: [boravanSettlement.id],
            });

            // Assert
            expect(ids).toEqual([concessionId]);
        });

        it("matches an opening period inclusively at both ends", async () => {
            // Arrange
            const organizationId = await createOfficer("OpenedPeriod");
            const concessionName = uniqueName("PCR OpenedPeriod");
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName,
                openedAt: februaryFirst,
                sequence: 1,
            });

            // Act
            const inside = await findAllIds({
                concessionName,
                openedFrom: februaryFirst,
                openedTo: februaryFirst,
            });
            const after = await findAllIds({
                concessionName,
                openedFrom: marchFirst,
            });

            // Assert
            expect(inside).toEqual([concessionId]);
            expect(after).toEqual([]);
        });

        it("matches each contract period independently", async () => {
            // Arrange
            const organizationId = await createOfficer("ContractPeriods");
            const concessionName = uniqueName("PCR ContractPeriods");
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName,
                openedAt: januaryFirst,
                sequence: 1,
                contractSignedOn: februaryFirst,
                contractStartsOn: marchFirst,
            });

            // Act
            const bySigned = await findAllIds({
                concessionName,
                contractSignedFrom: februaryFirst,
                contractSignedTo: februaryFirst,
            });
            const byStarts = await findAllIds({
                concessionName,
                contractStartsFrom: marchFirst,
            });
            const bySignedOutside = await findAllIds({
                concessionName,
                contractSignedFrom: marchFirst,
            });

            // Assert
            expect(bySigned).toEqual([concessionId]);
            expect(byStarts).toEqual([concessionId]);
            expect(bySignedOutside).toEqual([]);
        });

        it("bounds a contract period by Bulgarian calendar days", async () => {
            // Arrange
            const organizationId = await createOfficer("ContractDayBounds");
            const concessionName = uniqueName("PCR ContractDayBounds");
            const januaryThirtyFirst = new Date("2024-01-31T00:00:00.000Z");
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName,
                openedAt: januaryFirst,
                sequence: 1,
                contractSignedOn: januaryThirtyFirst,
            });
            const startOfFebruaryFirstInSofia = new Date(
                "2024-01-31T22:00:00.000Z",
            );
            const endOfJanuaryThirtyFirstInSofia = new Date(
                "2024-01-31T21:59:59.999Z",
            );

            // Act
            const fromNextDay = await findAllIds({
                concessionName,
                contractSignedFrom: startOfFebruaryFirstInSofia,
            });
            const toSameDay = await findAllIds({
                concessionName,
                contractSignedTo: endOfJanuaryThirtyFirstInSofia,
            });

            // Assert
            expect(fromNextDay).toEqual([]);
            expect(toSameDay).toEqual([concessionId]);
        });

        it("matches a termination period", async () => {
            // Arrange
            const organizationId = await createOfficer("TerminatedPeriod");
            const concessionName = uniqueName("PCR TerminatedPeriod");
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName,
                openedAt: januaryFirst,
                sequence: 1,
                status: ConcessionStatus.Terminated,
                terminatedOn: marchFirst,
            });

            // Act
            const ids = await findAllIds({
                concessionName,
                terminatedFrom: marchFirst,
                terminatedTo: marchFirst,
            });

            // Assert
            expect(ids).toEqual([concessionId]);
        });

        it("returns nothing for a period that ends before it starts", async () => {
            // Arrange
            const organizationId = await createOfficer("ReversedPeriod");
            const concessionName = uniqueName("PCR ReversedPeriod");
            await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName,
                openedAt: februaryFirst,
                sequence: 1,
            });

            // Act
            const ids = await findAllIds({
                concessionName,
                openedFrom: marchFirst,
                openedTo: januaryFirst,
            });

            // Assert
            expect(ids).toEqual([]);
        });

        it.each<[string, PublicConcessionFilterCriteria]>([
            [
                "concessionaire",
                {
                    concessionaireName:
                        staleSpecialLawBasicData.concessionaireName,
                },
            ],
            ["district", { districtIds: [vratsa] }],
            ["municipality", { municipalityIds: [boravan.id] }],
            ["settlement", { settlementIds: [boravanSettlement.id] }],
            [
                "contract signing date",
                {
                    contractSignedFrom: februaryFirst,
                    contractSignedTo: februaryFirst,
                },
            ],
            [
                "contract start date",
                {
                    contractStartsFrom: marchFirst,
                    contractStartsTo: marchFirst,
                },
            ],
        ])(
            "leaves out a special-law concession when filtered by the stale %s its law hides",
            async (_criterion, criteria) => {
                // Arrange
                const organizationId = await createOfficer("StaleFilter");
                const concessionName = uniqueName("PCR StaleFilter");
                await createRegisteredSpecialLawConcessionWithStaleBasicData({
                    concedentOrganizationId: organizationId,
                    concessionName,
                    openedAt: januaryFirst,
                    sequence: 1,
                    staleBasicData: staleSpecialLawBasicData,
                });

                // Act
                const ids = await findAllIds({ concessionName, ...criteria });

                // Assert
                expect(ids).toEqual([]);
            },
        );

        it("lists a special-law concession with its name, law and subject only when no criterion on its hidden data is set", async () => {
            // Arrange
            const organizationId = await createOfficer("StaleListed");
            const concessionName = uniqueName("PCR StaleListed");
            const { concessionId } =
                await createRegisteredSpecialLawConcessionWithStaleBasicData({
                    concedentOrganizationId: organizationId,
                    concessionName,
                    openedAt: januaryFirst,
                    sequence: 1,
                    staleBasicData: staleSpecialLawBasicData,
                });

            // Act
            const result =
                await publicConcessionRegisterReadOnlyRepository.findAll(
                    buildQuery({ concessionName }),
                );

            // Assert
            expect(result.items).toEqual([
                expect.objectContaining({
                    id: concessionId,
                    concessionName,
                    law: PublicConcessionLaw.Zuchk,
                    concessionSubjectType: PublicConcessionSubjectType.SeaBeach,
                    objectShortDescription: null,
                    placesOfPerformance: [],
                    concessionaireName: null,
                    contractSignedOn: null,
                    contractStartsOn: null,
                }),
            ]);
        });

        it("combines several criteria with AND", async () => {
            // Arrange
            const organizationId = await createOfficer("Combined");
            const marker = uniqueName("PCR Combined");
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName: `${marker} Match`,
                openedAt: februaryFirst,
                sequence: 1,
                isAboveEuropeanThreshold: true,
            });
            await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName: `${marker} OtherThreshold`,
                openedAt: februaryFirst,
                sequence: 2,
                isAboveEuropeanThreshold: false,
            });

            // Act
            const ids = await findAllIds({
                concessionName: marker,
                isAboveEuropeanThreshold: true,
                statuses: [PublicConcessionStatus.Open],
            });

            // Assert
            expect(ids).toEqual([concessionId]);
        });

        it("reports the pagination metadata of the matching rows", async () => {
            // Arrange
            const organizationId = await createOfficer("Pagination");
            const marker = uniqueName("PCR Pagination");
            for (const [index, openedAt] of [
                januaryFirst,
                februaryFirst,
                marchFirst,
            ].entries()) {
                await createRegisteredConcession({
                    concedentOrganizationId: organizationId,
                    concessionName: `${marker} ${index}`,
                    openedAt,
                    sequence: index + 1,
                });
            }

            // Act
            const result =
                await publicConcessionRegisterReadOnlyRepository.findAll(
                    buildQuery({
                        concessionName: marker,
                        page: 2,
                        pageSize: 2,
                    }),
                );

            // Assert
            expect(result.total).toBe(3);
            expect(result.page).toBe(2);
            expect(result.items).toHaveLength(1);
        });

        it("returns an empty page for criteria nothing matches", async () => {
            // Act
            const result =
                await publicConcessionRegisterReadOnlyRepository.findAll(
                    buildQuery({
                        concessionName: uniqueName("PCR Missing"),
                    }),
                );

            // Assert
            expect(result.total).toBe(0);
            expect(result.items).toEqual([]);
        });

        it("projects the concedent, the procedure and the opening date onto the row", async () => {
            // Arrange
            const concedentName = uniqueName("PCR Projection");
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("PCR Projection Org"),
                concedentName,
            });
            const procedureId = await createOriginProcedure();
            const concessionName = uniqueName("PCR Projection Conc");
            const { concessionId, publicationNumber } =
                await createRegisteredConcession({
                    concedentOrganizationId: organizationId,
                    concessionName,
                    openedAt: februaryFirst,
                    sequence: 1,
                    procedureId,
                    procedurePublicationNumber: "216-100/01.02.2024",
                    concessionaireName: "Концесионер ЕООД",
                });

            // Act
            const result =
                await publicConcessionRegisterReadOnlyRepository.findAll(
                    buildQuery({ concessionName }),
                );

            // Assert
            const [item] = result.items;
            expect(item.id).toBe(concessionId);
            expect(item.publicationNumber).toBe(publicationNumber);
            expect(item.concedentName).toBe(concedentName);
            expect(item.concedentType).toBe(ConcedentType.Municipal);
            expect(item.isJointConcession).toBe(false);
            expect(item.jointConcedentNames).toEqual([]);
            expect(item.concessionaireName).toBe("Концесионер ЕООД");
            expect(item.openedAt?.toISOString()).toBe(
                februaryFirst.toISOString(),
            );
            expect(item.procedure).toEqual({
                id: procedureId,
                publicationNumber: "216-100/01.02.2024",
            });
        });

        it("omits a procedure the concession never snapshotted a number for", async () => {
            // Arrange
            const organizationId = await createOfficer("NoProcedureNumber");
            const concessionName = uniqueName("PCR NoProcNumber");
            await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName,
                openedAt: februaryFirst,
                sequence: 1,
            });

            // Act
            const result =
                await publicConcessionRegisterReadOnlyRepository.findAll(
                    buildQuery({ concessionName }),
                );

            // Assert
            expect(result.items[0].procedure).toBeNull();
        });

        it("includes a migrated concession without a published award notice, with no opening date", async () => {
            // Arrange
            const organizationId = await createOfficer("NoNotice");
            const concessionName = uniqueName("PCR NoNotice");
            const { concessionId } =
                await createMigratedConcessionWithoutNotice({
                    concedentOrganizationId: organizationId,
                    concessionName,
                    sequence: 1,
                });

            // Act
            const result =
                await publicConcessionRegisterReadOnlyRepository.findAll(
                    buildQuery({ concessionName }),
                );

            // Assert
            expect(result.total).toBe(1);
            expect(result.items[0]).toMatchObject({
                id: concessionId,
                openedAt: null,
                procedure: null,
            });
        });

        it.each([
            { sortBy: undefined, order: "desc" as const },
            { sortBy: "openedAt" as const, order: "asc" as const },
            { sortBy: "openedAt" as const, order: "desc" as const },
        ])(
            "orders a migrated concession without a notice after every dated one (sort $sortBy, $order)",
            async ({ sortBy, order }) => {
                // Arrange
                const organizationId = await createOfficer("Last");
                const marker = uniqueName("PCR Last");
                const { concessionId: undated } =
                    await createMigratedConcessionWithoutNotice({
                        concedentOrganizationId: organizationId,
                        concessionName: `${marker} Undated`,
                        sequence: 1,
                    });
                const { concessionId: oldest } =
                    await createRegisteredConcession({
                        concedentOrganizationId: organizationId,
                        concessionName: `${marker} Oldest`,
                        openedAt: januaryFirst,
                        sequence: 2,
                    });
                const { concessionId: newest } =
                    await createRegisteredConcession({
                        concedentOrganizationId: organizationId,
                        concessionName: `${marker} Newest`,
                        openedAt: marchFirst,
                        sequence: 3,
                    });
                const datedIds =
                    order === "asc" ? [oldest, newest] : [newest, oldest];

                // Act
                const result =
                    await publicConcessionRegisterReadOnlyRepository.findAll(
                        buildQuery({ concessionName: marker, sortBy, order }),
                    );

                // Assert
                expect(result.items.map((item) => item.id)).toEqual([
                    ...datedIds,
                    undated,
                ]);
            },
        );

        it("pages from the dated concessions into the migrated ones without a notice", async () => {
            // Arrange
            const organizationId = await createOfficer("Paging");
            const marker = uniqueName("PCR Paging");
            const { concessionId: dated } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName: `${marker} Dated`,
                openedAt: januaryFirst,
                sequence: 1,
            });
            const { concessionId: undated } =
                await createMigratedConcessionWithoutNotice({
                    concedentOrganizationId: organizationId,
                    concessionName: `${marker} Undated`,
                    sequence: 2,
                });

            // Act
            const [firstPage, secondPage] = await Promise.all(
                [1, 2].map((page) =>
                    publicConcessionRegisterReadOnlyRepository.findAll(
                        buildQuery({
                            concessionName: marker,
                            page,
                            pageSize: 1,
                        }),
                    ),
                ),
            );

            // Assert
            expect(firstPage?.items.map((item) => item.id)).toEqual([dated]);
            expect(secondPage?.items.map((item) => item.id)).toEqual([undated]);
            expect(secondPage?.total).toBe(2);
        });

        it("orders a migrated concession without a notice among the dated ones by concession name", async () => {
            // Arrange
            const organizationId = await createOfficer("SortNoNotice");
            const marker = uniqueName("PCR SortNoNotice");
            const { concessionId: later } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName: `${marker} Zulu`,
                openedAt: januaryFirst,
                sequence: 1,
            });
            const { concessionId: earlier } =
                await createMigratedConcessionWithoutNotice({
                    concedentOrganizationId: organizationId,
                    concessionName: `${marker} Alpha`,
                    sequence: 2,
                });

            // Act
            const result =
                await publicConcessionRegisterReadOnlyRepository.findAll(
                    buildQuery({
                        concessionName: marker,
                        sortBy: "concessionName",
                        order: "asc",
                    }),
                );

            // Assert
            expect(result.items.map((item) => item.id)).toEqual([
                earlier,
                later,
            ]);
            expect(result.items[0]?.openedAt).toBeNull();
            expect(result.items[1]?.openedAt).toEqual(januaryFirst);
        });

        it.each([{ sortBy: undefined }, { sortBy: "concessionName" as const }])(
            "excludes a migrated concession without a notice from an opening-date filter (sort $sortBy)",
            async ({ sortBy }) => {
                // Arrange
                const organizationId = await createOfficer("NoNoticeDate");
                const marker = uniqueName("PCR NoNoticeDate");
                const { concessionId: dated } =
                    await createRegisteredConcession({
                        concedentOrganizationId: organizationId,
                        concessionName: `${marker} Dated`,
                        openedAt: februaryFirst,
                        sequence: 1,
                    });
                await createMigratedConcessionWithoutNotice({
                    concedentOrganizationId: organizationId,
                    concessionName: `${marker} Undated`,
                    sequence: 2,
                });

                // Act
                const result =
                    await publicConcessionRegisterReadOnlyRepository.findAll(
                        buildQuery({
                            concessionName: marker,
                            sortBy,
                            openedFrom: januaryFirst,
                        }),
                    );

                // Assert
                expect(result.items.map((item) => item.id)).toEqual([dated]);
            },
        );
    });
});
