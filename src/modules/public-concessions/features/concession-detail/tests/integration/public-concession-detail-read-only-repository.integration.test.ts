import { describe, expect, it } from "vitest";

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { prisma } from "@/building-blocks/infrastructure/database";
import { BgPublicationFormKey } from "@/building-blocks/publication-forms-shared";
import {
    attachConcessionAmendmentNotice,
    attachDraftConcessionAwardNotice,
    ConcessionDocumentType,
    ConcessionStatus,
    createConcessionDocument,
    createConcessionOfficer,
    createMigratedConcessionWithoutNotice,
    createOriginProcedure,
    createProcedureBornConcession,
    createRegisteredConcession,
    createRegisteredSpecialLawConcessionWithStaleBasicData,
    createSpecialLawConcession,
    forceOpenConcession,
    publishConcessionAmendmentNotice,
    publishConcessionAwardNotice,
    stampNoticeDocument,
} from "@/tests/integration/public-concession-detail-initial-data-factory";
import { renameConcedentProfile } from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import {
    PublicConcessionLaw,
    PublicConcessionStatus,
    PublicConcessionSubjectType,
} from "../../../concession-register";
import { PublicConcessionPublicationKind } from "../../domain/public-concession-detail-query";
import { publicConcessionDetailReadOnlyRepository } from "../../infrastructure/public-concession-detail-read-only-repository";

const openedAt = new Date("2024-05-01T10:00:00.000Z");
const amendedAt = new Date("2024-08-01T10:00:00.000Z");

let sequence = 5000;

function nextSequence(): number {
    sequence += 1;

    return sequence;
}

async function createOfficer(label: string): Promise<string> {
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName(`PCD ${label} Org`),
        concedentName: uniqueName(`PCD ${label} Conc`),
    });

    return organizationId;
}

async function createPublicConcession(
    label: string,
    overrides: Partial<Parameters<typeof createRegisteredConcession>[0]> = {},
): Promise<{
    readonly concessionId: string;
    readonly publicationNumber: string;
}> {
    const concedentOrganizationId = await createOfficer(label);

    return createRegisteredConcession({
        concedentOrganizationId,
        concessionName: uniqueName(`Концесия ${label}`),
        openedAt,
        sequence: nextSequence(),
        ...overrides,
    });
}

describe("publicConcessionDetailReadOnlyRepository.findDetailById", () => {
    describe("success", () => {
        it("projects the concession, its concedent and its opening date", async () => {
            // Arrange
            const concessionName = uniqueName("Концесия за морски плаж");
            const concedentOrganizationId = await createOfficer("Projection");
            const { concessionId, publicationNumber } =
                await createRegisteredConcession({
                    concedentOrganizationId,
                    concessionName,
                    openedAt,
                    sequence: nextSequence(),
                    concedentType: ConcedentType.Municipal,
                    isAboveEuropeanThreshold: true,
                });

            // Act
            const detail =
                await publicConcessionDetailReadOnlyRepository.findDetailById(
                    concessionId,
                );

            // Assert
            expect(detail).not.toBeNull();
            expect(detail?.id).toBe(concessionId);
            expect(detail?.publicationNumber).toBe(publicationNumber);
            expect(detail?.concessionName).toBe(concessionName);
            expect(detail?.status).toBe(PublicConcessionStatus.Open);
            expect(detail?.isAboveEuropeanThreshold).toBe(true);
            expect(detail?.concedentType).toBe(ConcedentType.Municipal);
            expect(detail?.openedAt).toEqual(openedAt);
            expect(detail?.isJointConcession).toBe(false);
            expect(detail?.jointConcedentNames).toEqual([]);
            expect(detail?.isAnnex4Exception).toBe(false);
        });

        // Read straight off the column the concessions module owns, which is
        // exactly the dependency this read model's tests exist to hold.
        it("marks a ЗК concession awarded under Приложение № 4 without a procedure", async () => {
            // Arrange
            const concedentOrganizationId = await createOfficer("AnnexFour");
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId,
                concessionName: uniqueName("Концесия по Приложение № 4"),
                openedAt,
                sequence: nextSequence(),
            });
            await prisma.concession.update({
                where: { id: concessionId },
                data: {
                    origin: "ANNEX_4_EXCEPTION",
                    procedureId: null,
                    procedurePublicationNumber: null,
                },
            });

            // Act
            const detail =
                await publicConcessionDetailReadOnlyRepository.findDetailById(
                    concessionId,
                );

            // Assert
            expect(detail?.law).toBe(ConcessionLaw.Zk);
            expect(detail?.isAnnex4Exception).toBe(true);
            expect(detail?.procedure).toBeNull();
        });

        it("names every joint concedent of a joint concession in order", async () => {
            // Arrange
            const firstJointConcedentName = uniqueName("PCD Joint First Conc");
            const secondJointConcedentName = uniqueName(
                "PCD Joint Second Conc",
            );
            const { organizationId: firstJointConcedentOrganizationId } =
                await createConcessionOfficer({
                    organizationName: uniqueName("PCD Joint First Org"),
                    concedentName: firstJointConcedentName,
                });
            const { organizationId: secondJointConcedentOrganizationId } =
                await createConcessionOfficer({
                    organizationName: uniqueName("PCD Joint Second Org"),
                    concedentName: secondJointConcedentName,
                });
            const { concessionId } = await createPublicConcession("Joint", {
                jointConcedentOrganizationIds: [
                    firstJointConcedentOrganizationId,
                    secondJointConcedentOrganizationId,
                ],
            });

            // Act
            const detail =
                await publicConcessionDetailReadOnlyRepository.findDetailById(
                    concessionId,
                );

            // Assert
            expect(detail?.isJointConcession).toBe(true);
            expect(detail?.jointConcedentNames).toEqual([
                firstJointConcedentName,
                secondJointConcedentName,
            ]);
        });

        it("returns the concedent and partner names the concession states after both profiles are renamed", async () => {
            // Arrange
            const statedConcedentName = uniqueName("PCD Stated Conc");
            const statedPartnerName = uniqueName("PCD Stated Partner");
            const { organizationId: partnerOrganizationId } =
                await createConcessionOfficer({
                    organizationName: uniqueName("PCD Stated Partner Org"),
                    concedentName: statedPartnerName,
                });
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("PCD Stated Org"),
                concedentName: statedConcedentName,
            });
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId: organizationId,
                concessionName: uniqueName("Концесия Stated"),
                openedAt,
                sequence: nextSequence(),
                jointConcedentOrganizationIds: [partnerOrganizationId],
            });
            await renameConcedentProfile({
                organizationId,
                concedentName: uniqueName("PCD Renamed Conc"),
            });
            await renameConcedentProfile({
                organizationId: partnerOrganizationId,
                concedentName: uniqueName("PCD Renamed Partner"),
            });

            // Act
            const detail =
                await publicConcessionDetailReadOnlyRepository.findDetailById(
                    concessionId,
                );

            // Assert
            expect(detail?.concedentName).toBe(statedConcedentName);
            expect(detail?.jointConcedentNames).toEqual([statedPartnerName]);
        });

        it("links the procedure once its snapshotted registry number is set", async () => {
            // Arrange
            const procedurePublicationNumber = uniqueName("1112-1");
            // The origin procedure is opened by whoever is signed in, so the
            // concedent has to exist before it rather than after.
            const concedentOrganizationId = await createOfficer("Procedure");
            const procedureId = await createOriginProcedure();
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId,
                concessionName: uniqueName("Концесия Procedure"),
                openedAt,
                sequence: nextSequence(),
                procedureId,
                procedurePublicationNumber,
            });

            // Act
            const detail =
                await publicConcessionDetailReadOnlyRepository.findDetailById(
                    concessionId,
                );

            // Assert
            expect(detail?.procedure).toEqual({
                id: procedureId,
                publicationNumber: procedurePublicationNumber,
            });
        });

        it("returns no procedure link while the snapshotted registry number is unset", async () => {
            // Arrange
            const { concessionId } = await createPublicConcession("NoLotId");

            // Act
            const detail =
                await publicConcessionDetailReadOnlyRepository.findDetailById(
                    concessionId,
                );

            // Assert
            expect(detail?.procedure).toBeNull();
        });

        it("returns the contract value as a number rather than a Decimal", async () => {
            // Arrange
            const contractValueEur = 1_250_000.5;
            const { concessionId } = await createPublicConcession("Value");
            await prisma.concession.update({
                where: { id: concessionId },
                data: { contractValueEur },
            });

            // Act
            const detail =
                await publicConcessionDetailReadOnlyRepository.findDetailById(
                    concessionId,
                );

            // Assert
            expect(detail?.contractValueEur).toBe(contractValueEur);
            expect(detail?.contractValueBgn).toBeNull();
        });

        it("carries the BGN original of the contract value of a migrated terminated concession", async () => {
            // Arrange
            const contractValueEur = 1_022_583.76;
            const contractValueBgn = 2_000_000;
            const { concessionId } = await createPublicConcession("Bgn Value", {
                status: ConcessionStatus.Terminated,
                terminatedOn: new Date("2025-01-15T00:00:00.000Z"),
            });
            await prisma.concession.update({
                where: { id: concessionId },
                data: { isMigrated: true, contractValueEur, contractValueBgn },
            });

            // Act
            const detail =
                await publicConcessionDetailReadOnlyRepository.findDetailById(
                    concessionId,
                );

            // Assert
            expect(detail?.contractValueEur).toBe(contractValueEur);
            expect(detail?.contractValueBgn).toBe(contractValueBgn);
        });

        it("carries the termination date of a terminated concession", async () => {
            // Arrange
            const terminatedOn = new Date("2025-01-15T00:00:00.000Z");
            const { concessionId } = await createPublicConcession(
                "Terminated",
                { status: ConcessionStatus.Terminated, terminatedOn },
            );

            // Act
            const detail =
                await publicConcessionDetailReadOnlyRepository.findDetailById(
                    concessionId,
                );

            // Assert
            expect(detail?.status).toBe(PublicConcessionStatus.Terminated);
            expect(detail?.terminatedOn).toEqual(terminatedOn);
        });

        it("returns a migrated concession without a published award notice, with no opening date and no publications", async () => {
            // Arrange
            const concedentOrganizationId = await createOfficer("NoNotice");
            const { concessionId, publicationNumber } =
                await createMigratedConcessionWithoutNotice({
                    concedentOrganizationId,
                    concessionName: uniqueName("Концесия NoNotice"),
                    sequence: nextSequence(),
                });

            // Act
            const detail =
                await publicConcessionDetailReadOnlyRepository.findDetailById(
                    concessionId,
                );

            // Assert
            expect(detail).toMatchObject({
                id: concessionId,
                publicationNumber,
                status: PublicConcessionStatus.Open,
                openedAt: null,
                publications: [],
                procedure: null,
            });
        });

        it("leaves out the hidden basic data of a ЗУЧК concession that still holds stale values and keeps its notices", async () => {
            // Arrange
            const concessionName = uniqueName("Концесия за морски плаж");
            const concedentOrganizationId = await createOfficer("StaleZuchk");
            const { concessionId } =
                await createRegisteredSpecialLawConcessionWithStaleBasicData({
                    concedentOrganizationId,
                    concessionName,
                    openedAt,
                    sequence: nextSequence(),
                    staleBasicData: {
                        concessionaireName: uniqueName("Остарял концесионер"),
                        placesOfPerformance: [
                            { settlement: "00151", municipality: "BGS04" },
                        ],
                        contractSignedOn: new Date("2024-04-01T00:00:00.000Z"),
                        contractStartsOn: new Date("2024-04-15T00:00:00.000Z"),
                        contractValueEur: 1_250_000.5,
                        contractDurationMonths: 60,
                        subjectShortDescription:
                            "Остаряло описание на предмета",
                        objectShortDescription: "Остаряло описание на обекта",
                        concessionTerritory: "Остаряла концесионна територия",
                    },
                });
            await publishConcessionAmendmentNotice({
                concessionId,
                publishedAt: amendedAt,
            });

            // Act
            const detail =
                await publicConcessionDetailReadOnlyRepository.findDetailById(
                    concessionId,
                );

            // Assert
            expect(detail).toEqual(
                expect.objectContaining({
                    concessionName,
                    law: PublicConcessionLaw.Zuchk,
                    concessionSubjectType: PublicConcessionSubjectType.SeaBeach,
                    subjectShortDescription: null,
                    objectShortDescription: null,
                    concessionTerritory: null,
                    placesOfPerformance: [],
                    concessionaireName: null,
                    contractValueEur: null,
                    contractValueBgn: null,
                    contractSignedOn: null,
                    contractStartsOn: null,
                    contractDurationMonths: null,
                }),
            );
            expect(
                detail?.publications.map((publication) => publication.kind),
            ).toEqual([
                PublicConcessionPublicationKind.AwardNotice,
                PublicConcessionPublicationKind.AmendmentNotice,
            ]);
        });

        it("lists the award notice and a later amendment notice in publish order", async () => {
            // Arrange
            const { concessionId } = await createPublicConcession("Notices");
            await publishConcessionAmendmentNotice({
                concessionId,
                publishedAt: amendedAt,
            });

            // Act
            const detail =
                await publicConcessionDetailReadOnlyRepository.findDetailById(
                    concessionId,
                );

            // Assert
            expect(detail?.publications).toHaveLength(2);
            expect(detail?.publications[0]?.kind).toBe(
                PublicConcessionPublicationKind.AwardNotice,
            );
            expect(detail?.publications[0]?.publishedAt).toEqual(openedAt);
            expect(detail?.publications[1]?.kind).toBe(
                PublicConcessionPublicationKind.AmendmentNotice,
            );
            expect(detail?.publications[1]?.publishedAt).toEqual(amendedAt);
        });

        it("carries the State Gazette issue an amendment notice reports", async () => {
            // Arrange
            const stateGazetteIssueNumber = "42";
            const stateGazetteIssueDate = new Date("2024-08-05T00:00:00.000Z");
            const { concessionId } = await createPublicConcession("Gazette");
            await publishConcessionAmendmentNotice({
                concessionId,
                publishedAt: amendedAt,
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Act
            const detail =
                await publicConcessionDetailReadOnlyRepository.findDetailById(
                    concessionId,
                );

            // Assert
            const amendmentNotice = detail?.publications.find(
                (publication) =>
                    publication.kind ===
                    PublicConcessionPublicationKind.AmendmentNotice,
            );
            expect(amendmentNotice?.stateGazetteIssueNumber).toBe(
                stateGazetteIssueNumber,
            );
            expect(amendmentNotice?.stateGazetteIssueDate).toEqual(
                stateGazetteIssueDate,
            );
        });

        it("reports hasDocument false until the notice document has been stored", async () => {
            // Arrange
            const { concessionId } = await createPublicConcession("NoDoc");
            const { concessionPublicationId } =
                await publishConcessionAmendmentNotice({
                    concessionId,
                    publishedAt: amendedAt,
                });

            // Act
            const before =
                await publicConcessionDetailReadOnlyRepository.findDetailById(
                    concessionId,
                );
            await stampNoticeDocument({ concessionPublicationId });
            const after =
                await publicConcessionDetailReadOnlyRepository.findDetailById(
                    concessionId,
                );

            // Assert
            const findAmendmentNotice = (
                detail: Awaited<
                    ReturnType<
                        typeof publicConcessionDetailReadOnlyRepository.findDetailById
                    >
                >,
            ) =>
                detail?.publications.find(
                    (publication) =>
                        publication.kind ===
                        PublicConcessionPublicationKind.AmendmentNotice,
                );
            expect(findAmendmentNotice(before)?.hasDocument).toBe(false);
            expect(findAmendmentNotice(after)?.hasDocument).toBe(true);
        });

        it("omits a notice that has not been published", async () => {
            // Arrange
            const { concessionId } =
                await createPublicConcession("Unpublished");
            await attachConcessionAmendmentNotice({ concessionId });

            // Act
            const detail =
                await publicConcessionDetailReadOnlyRepository.findDetailById(
                    concessionId,
                );

            // Assert
            expect(detail?.publications).toHaveLength(1);
            expect(detail?.publications[0]?.kind).toBe(
                PublicConcessionPublicationKind.AwardNotice,
            );
        });

        // The финализиран ЗПБ/ЗВ Формуляр is the very row the visibility rule
        // stands on, yet it is internal-only and never listed — the exclusion
        // is application code, so this assertion is load-bearing
        // (docs/adr/0014-zpb-zv-concession-lot-forms.md).
        it.each([
            {
                lawName: "ЗПБ",
                law: ConcessionLaw.Zpb,
                formKey: BgPublicationFormKey.ZpbOpenConcessionLot,
                label: "ZpbInternal",
            },
            {
                lawName: "ЗВ",
                law: ConcessionLaw.Zv,
                formKey: BgPublicationFormKey.ZvOpenConcessionLot,
                label: "ZvInternal",
            },
        ])(
            "returns a $lawName lot with an empty publications list, its internal-only Формуляр excluded",
            async ({ law, formKey, label }) => {
                // Arrange
                const concedentOrganizationId = await createOfficer(label);
                const { concessionId } = await createSpecialLawConcession({
                    concedentOrganizationId,
                    law,
                    concessionName: uniqueName("Концесия за добив"),
                });
                await forceOpenConcession({
                    concessionId,
                    sequence: nextSequence(),
                    publishedAt: openedAt,
                });
                const { concessionPublicationId } =
                    await publishConcessionAwardNotice({
                        concessionId,
                        publishedAt: openedAt,
                        formKey,
                    });
                // A stored document must not re-expose the record either.
                await stampNoticeDocument({ concessionPublicationId });

                // Act
                const detail =
                    await publicConcessionDetailReadOnlyRepository.findDetailById(
                        concessionId,
                    );

                // Assert — the lot is public exactly because the Формуляр is
                // финализиран, but the record itself is not listed.
                expect(detail).not.toBeNull();
                expect(detail?.id).toBe(concessionId);
                expect(detail?.publications).toHaveLength(0);
            },
        );

        it("returns null for a concession whose award notice is still a draft", async () => {
            // Arrange
            const concedentOrganizationId = await createOfficer("Draft");
            const { concessionId } = await createProcedureBornConcession({
                concedentOrganizationId,
                concessionName: uniqueName("Концесия в проект"),
                isAboveEuropeanThreshold: false,
            });
            await forceOpenConcession({
                concessionId,
                sequence: nextSequence(),
                publishedAt: openedAt,
            });
            await attachDraftConcessionAwardNotice({ concessionId });

            // Act
            const detail =
                await publicConcessionDetailReadOnlyRepository.findDetailById(
                    concessionId,
                );

            // Assert
            expect(detail).toBeNull();
        });

        it("returns null for a concession that has not left DRAFT", async () => {
            // Arrange
            const concedentOrganizationId = await createOfficer("StillDraft");
            const { concessionId } = await createProcedureBornConcession({
                concedentOrganizationId,
                concessionName: uniqueName("Неоткрита концесия"),
                isAboveEuropeanThreshold: false,
            });

            // Act
            const detail =
                await publicConcessionDetailReadOnlyRepository.findDetailById(
                    concessionId,
                );

            // Assert
            expect(detail).toBeNull();
        });

        it("returns null for an amendment working copy", async () => {
            // Arrange
            const { concessionId: originalId } =
                await createPublicConcession("Original");
            const { concessionId: amendmentId } =
                await createPublicConcession("Amendment");
            // An amendment carries no procedure of its own: a faithful copy would
            // violate the unique procedureId, which the schema states as a CHECK.
            await prisma.concession.update({
                where: { id: amendmentId },
                data: {
                    amendmentOfConcessionId: originalId,
                    procedureId: null,
                },
            });

            // Act
            const detail =
                await publicConcessionDetailReadOnlyRepository.findDetailById(
                    amendmentId,
                );

            // Assert
            expect(detail).toBeNull();
        });

        it("returns null for an unknown id", async () => {
            // Arrange
            const unknownId = "00000000-0000-4000-8000-000000000000";

            // Act
            const detail =
                await publicConcessionDetailReadOnlyRepository.findDetailById(
                    unknownId,
                );

            // Assert
            expect(detail).toBeNull();
        });
    });
});

describe("publicConcessionDetailReadOnlyRepository.findPublicDocumentsById", () => {
    describe("success", () => {
        it("returns an empty list for a concession with no documents", async () => {
            // Arrange
            const { concessionId } = await createPublicConcession("NoDocs");

            // Act
            const documents =
                await publicConcessionDetailReadOnlyRepository.findPublicDocumentsById(
                    concessionId,
                );

            // Assert
            expect(documents).toHaveLength(0);
        });

        it("returns the document with its stored file name and current version", async () => {
            // Arrange
            const description = uniqueName("Концесионен договор");
            const { concessionId } = await createPublicConcession("OneDoc");
            const { concessionDocumentId, currentEntryId } =
                await createConcessionDocument({
                    concessionId,
                    description,
                    type: ConcessionDocumentType.ContractOriginal,
                });

            // Act
            const documents =
                await publicConcessionDetailReadOnlyRepository.findPublicDocumentsById(
                    concessionId,
                );

            // Assert
            expect(documents).toHaveLength(1);
            expect(documents[0]?.id).toBe(concessionDocumentId);
            expect(documents[0]?.description).toBe(description);
            expect(documents[0]?.versions).toHaveLength(1);
            expect(documents[0]?.versions[0]?.entryId).toBe(currentEntryId);
            expect(documents[0]?.versions[0]?.isCurrent).toBe(true);
            expect(documents[0]?.versions[0]?.documentName).not.toBe("");
        });

        it("returns every public version newest first with only one current", async () => {
            // Arrange
            const { concessionId } = await createPublicConcession("Versions");
            const { currentEntryId, previousEntryId } =
                await createConcessionDocument({
                    concessionId,
                    withSecondVersion: true,
                });

            // Act
            const documents =
                await publicConcessionDetailReadOnlyRepository.findPublicDocumentsById(
                    concessionId,
                );

            // Assert
            expect(documents[0]?.versions).toHaveLength(2);
            expect(documents[0]?.versions[0]?.entryId).toBe(currentEntryId);
            expect(documents[0]?.versions[0]?.isCurrent).toBe(true);
            expect(documents[0]?.versions[1]?.entryId).toBe(previousEntryId);
            expect(documents[0]?.versions[1]?.isCurrent).toBe(false);
        });

        it("excludes a document hidden from the public", async () => {
            // Arrange
            const { concessionId } = await createPublicConcession("Hidden");
            await createConcessionDocument({
                concessionId,
                isDocumentPublic: false,
            });

            // Act
            const documents =
                await publicConcessionDetailReadOnlyRepository.findPublicDocumentsById(
                    concessionId,
                );

            // Assert
            expect(documents).toHaveLength(0);
        });

        it("excludes a version hidden from the public", async () => {
            // Arrange
            const { concessionId } =
                await createPublicConcession("HiddenVersion");
            const { currentEntryId } = await createConcessionDocument({
                concessionId,
                withSecondVersion: true,
                isPreviousVersionPublic: false,
            });

            // Act
            const documents =
                await publicConcessionDetailReadOnlyRepository.findPublicDocumentsById(
                    concessionId,
                );

            // Assert
            expect(documents[0]?.versions).toHaveLength(1);
            expect(documents[0]?.versions[0]?.entryId).toBe(currentEntryId);
        });

        it("excludes a deleted document", async () => {
            // Arrange
            const { concessionId } = await createPublicConcession("Deleted");
            // Not the contract: it is a required type, and the last document of
            // a required type cannot be deleted at all.
            await createConcessionDocument({
                concessionId,
                type: ConcessionDocumentType.Other,
                isDeleted: true,
            });

            // Act
            const documents =
                await publicConcessionDetailReadOnlyRepository.findPublicDocumentsById(
                    concessionId,
                );

            // Assert
            expect(documents).toHaveLength(0);
        });

        // The page resolves the documents alongside the detail rather than
        // after it, so this query cannot inherit visibility from
        // `findDetailById` and carries the rule itself.
        it("returns no documents for a concession that has not left DRAFT", async () => {
            // Arrange
            const concedentOrganizationId =
                await createOfficer("DocsStillDraft");
            const { concessionId } = await createProcedureBornConcession({
                concedentOrganizationId,
                concessionName: uniqueName("Неоткрита концесия с документи"),
                isAboveEuropeanThreshold: false,
            });
            await createConcessionDocument({
                concessionId,
                type: ConcessionDocumentType.ContractOriginal,
            });

            // Act
            const documents =
                await publicConcessionDetailReadOnlyRepository.findPublicDocumentsById(
                    concessionId,
                );

            // Assert
            expect(documents).toHaveLength(0);
        });

        it("returns no documents for an amendment working copy", async () => {
            // Arrange
            const { concessionId: originalId } =
                await createPublicConcession("DocsOriginal");
            const { concessionId: amendmentId } =
                await createPublicConcession("DocsAmendment");
            await createConcessionDocument({
                concessionId: amendmentId,
                type: ConcessionDocumentType.ContractOriginal,
            });
            // An amendment carries no procedure of its own: a faithful copy would
            // violate the unique procedureId, which the schema states as a CHECK.
            await prisma.concession.update({
                where: { id: amendmentId },
                data: {
                    amendmentOfConcessionId: originalId,
                    procedureId: null,
                },
            });

            // Act
            const documents =
                await publicConcessionDetailReadOnlyRepository.findPublicDocumentsById(
                    amendmentId,
                );

            // Assert
            expect(documents).toHaveLength(0);
        });

        it("returns no documents for a concession whose Lot ID has not been minted", async () => {
            // Arrange
            const { concessionId } =
                await createPublicConcession("DocsNoLotId");
            await createConcessionDocument({
                concessionId,
                type: ConcessionDocumentType.ContractOriginal,
            });
            await prisma.concession.update({
                where: { id: concessionId },
                data: { publicationNumber: null },
            });

            // Act
            const documents =
                await publicConcessionDetailReadOnlyRepository.findPublicDocumentsById(
                    concessionId,
                );

            // Assert
            expect(documents).toHaveLength(0);
        });
    });
});
