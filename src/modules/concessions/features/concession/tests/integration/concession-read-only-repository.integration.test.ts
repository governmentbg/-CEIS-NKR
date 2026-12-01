import { describe, expect, it } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    beginConcessionPublication,
    completeSpecialLawConcessionData,
    createConcessionOfficer,
    createProcedureBornConcession,
    createSpecialLawConcession,
    forceOpenConcession,
    readConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionReadOnlyRepository } from "../../infrastructure/concession-read-only-repository";
import { concessionTestingRepository } from "./concession-testing-repository";

// Four concessions of one concedent, of which only the open migrated one
// whose basic data is not yet enriched awaits enrichment.
async function createConcessionsAroundEnrichment() {
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName("Enrichment List Municipality"),
        concedentName: uniqueName("Enrichment List Concedent"),
    });
    const createOpen = async (name: string) => {
        const { concessionId } = await createSpecialLawConcession({
            concedentOrganizationId: organizationId,
            concessionName: uniqueName(name),
        });
        await completeSpecialLawConcessionData({ concessionId });
        await forceOpenConcession({ concessionId });

        return concessionId;
    };
    const awaitingId = await createOpen("Очакваща обогатяване концесия");
    await concessionTestingRepository.stampMigrated(awaitingId);
    const enrichedId = await createOpen("Обогатена концесия");
    await concessionTestingRepository.stampMigrated(enrichedId);
    await concessionTestingRepository.stampBasicDataEnriched(enrichedId);
    await createOpen("Нова концесия");
    const { concessionId: migratedDraftId } = await createSpecialLawConcession({
        concedentOrganizationId: organizationId,
        concessionName: uniqueName("Мигрирана чернова"),
    });
    await concessionTestingRepository.stampMigrated(migratedDraftId);

    return { organizationId, awaitingId };
}

describe("concessionReadOnlyRepository.countAwaitingEnrichment", () => {
    describe("success", () => {
        it("counts only the open migrated concessions not yet enriched", async () => {
            // Arrange
            const { organizationId } =
                await createConcessionsAroundEnrichment();

            // Act
            const count =
                await concessionReadOnlyRepository.countAwaitingEnrichment(
                    organizationId,
                );

            // Assert
            expect(count).toBe(1);
        });
    });
});

describe("concessionReadOnlyRepository.findAll", () => {
    describe("success", () => {
        it("narrows the page to the concessions awaiting enrichment", async () => {
            // Arrange
            const { organizationId, awaitingId } =
                await createConcessionsAroundEnrichment();

            // Act
            const result = await concessionReadOnlyRepository.findAll({
                page: 1,
                pageSize: 10,
                order: "asc",
                concedentOrganizationId: organizationId,
                isAwaitingEnrichment: true,
            });

            // Assert
            expect(result.items.map((item) => item.id)).toEqual([awaitingId]);
            expect(result.total).toBe(1);
        });

        it("flags only the open migrated concession not yet enriched as awaiting enrichment", async () => {
            // Arrange
            const { organizationId, awaitingId } =
                await createConcessionsAroundEnrichment();

            // Act
            const result = await concessionReadOnlyRepository.findAll({
                page: 1,
                pageSize: 10,
                order: "asc",
                concedentOrganizationId: organizationId,
            });

            // Assert
            expect(result.items).toHaveLength(4);
            expect(
                result.items
                    .filter((item) => item.isAwaitingEnrichment)
                    .map((item) => item.id),
            ).toEqual([awaitingId]);
        });

        it("returns only the requesting concedent's concessions", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Ownlist Municipality"),
                concedentName: uniqueName("Ownlist Concedent"),
            });
            const { concessionId } = await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                concessionName: uniqueName("Собствена концесия"),
            });
            const foreign = await createConcessionOfficer({
                organizationName: uniqueName("Foreignlist Municipality"),
                concedentName: uniqueName("Foreignlist Concedent"),
            });
            await createSpecialLawConcession({
                concedentOrganizationId: foreign.organizationId,
                concessionName: uniqueName("Чужда концесия"),
            });

            // Act
            const result = await concessionReadOnlyRepository.findAll({
                page: 1,
                pageSize: 10,
                order: "asc",
                concedentOrganizationId: organizationId,
            });

            // Assert
            expect(result.items.map((item) => item.id)).toEqual([concessionId]);
            expect(result.total).toBe(1);
        });

        it("narrows the page to the requested statuses and search term", async () => {
            // Arrange
            const searchedName = uniqueName("Плажна концесия");
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Filterlist Municipality"),
                concedentName: uniqueName("Filterlist Concedent"),
            });
            const { concessionId } = await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                law: ConcessionLaw.Zuchk,
                concessionName: searchedName,
            });
            await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                law: ConcessionLaw.Zpb,
                concessionName: uniqueName("Рудна концесия"),
            });

            // Act
            const result = await concessionReadOnlyRepository.findAll({
                page: 1,
                pageSize: 10,
                order: "asc",
                search: searchedName,
                concedentOrganizationId: organizationId,
                statuses: [ConcessionStatus.Draft],
            });

            // Assert
            expect(result.items.map((item) => item.id)).toEqual([concessionId]);
            expect(result.items[0]?.law).toBe(ConcessionLaw.Zuchk);
            expect(result.items[0]?.publicationNumber).toBeNull();
        });

        it("matches the search term against the publication number", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Numbersearch Municipality"),
                concedentName: uniqueName("Numbersearch Concedent"),
            });
            const { concessionId } = await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                concessionName: uniqueName("Номерирана концесия"),
            });
            await completeSpecialLawConcessionData({ concessionId });
            await forceOpenConcession({ concessionId });
            await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                concessionName: uniqueName("Ненумерирана концесия"),
            });
            const { publicationNumber } = await readConcession(concessionId);

            // Act
            const result = await concessionReadOnlyRepository.findAll({
                page: 1,
                pageSize: 10,
                order: "asc",
                search: publicationNumber ?? undefined,
                concedentOrganizationId: organizationId,
            });

            // Assert
            expect(publicationNumber).not.toBeNull();
            expect(result.items.map((item) => item.id)).toEqual([concessionId]);
            expect(result.items[0]?.publicationNumber).toBe(publicationNumber);
        });

        it("narrows the page to the requested laws", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Lawfilter Municipality"),
                concedentName: uniqueName("Lawfilter Concedent"),
            });
            const { concessionId } = await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                law: ConcessionLaw.Zv,
                concessionName: uniqueName("Концесия за минерална вода"),
            });
            await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                law: ConcessionLaw.Zuchk,
                concessionName: uniqueName("Концесия за морски плаж"),
            });

            // Act
            const result = await concessionReadOnlyRepository.findAll({
                page: 1,
                pageSize: 10,
                order: "asc",
                concedentOrganizationId: organizationId,
                laws: [ConcessionLaw.Zv],
            });

            // Assert
            expect(result.items.map((item) => item.id)).toEqual([concessionId]);
            expect(result.total).toBe(1);
        });

        it("carries the European threshold only for a procedure-born concession", async () => {
            // Arrange
            const isAboveEuropeanThreshold = true;
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Threshold Municipality"),
                concedentName: uniqueName("Threshold Concedent"),
            });
            const fromProcedure = await createProcedureBornConcession({
                concedentOrganizationId: organizationId,
                isAboveEuropeanThreshold,
                concessionName: uniqueName("Концесия от процедура"),
            });
            const specialLaw = await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                concessionName: uniqueName("Концесия по специален закон"),
            });

            // Act
            const result = await concessionReadOnlyRepository.findAll({
                page: 1,
                pageSize: 10,
                order: "asc",
                concedentOrganizationId: organizationId,
            });

            // Assert
            const byId = new Map(
                result.items.map((item) => [item.id, item] as const),
            );
            expect(
                byId.get(fromProcedure.concessionId)?.isAboveEuropeanThreshold,
            ).toBe(isAboveEuropeanThreshold);
            expect(
                byId.get(specialLaw.concessionId)?.isAboveEuropeanThreshold,
            ).toBeNull();
        });

        it("carries whether each concession was migrated", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Migrated Municipality"),
                concedentName: uniqueName("Migrated Concedent"),
            });
            const migrated = await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                concessionName: uniqueName("Мигрирана концесия"),
            });
            const native = await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                concessionName: uniqueName("Нова концесия"),
            });
            await concessionTestingRepository.stampMigrated(
                migrated.concessionId,
            );

            // Act
            const result = await concessionReadOnlyRepository.findAll({
                page: 1,
                pageSize: 10,
                order: "asc",
                concedentOrganizationId: organizationId,
            });

            // Assert
            const byId = new Map(
                result.items.map((item) => [item.id, item] as const),
            );
            expect(byId.get(migrated.concessionId)?.isMigrated).toBe(true);
            expect(byId.get(native.concessionId)?.isMigrated).toBe(false);
        });

        it("returns an empty page for a status no concession is in", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Nostatus Municipality"),
                concedentName: uniqueName("Nostatus Concedent"),
            });
            await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                concessionName: uniqueName("Чернова концесия"),
            });

            // Act
            const result = await concessionReadOnlyRepository.findAll({
                page: 1,
                pageSize: 10,
                order: "asc",
                concedentOrganizationId: organizationId,
                statuses: [ConcessionStatus.Terminated],
            });

            // Assert
            expect(result.items).toEqual([]);
            expect(result.total).toBe(0);
        });
    });
});

describe("concessionReadOnlyRepository.findAllForPublicMap", () => {
    describe("success", () => {
        it("returns published concessions from every concedent organization with their coordinates", async () => {
            // Arrange
            const first = await createConcessionOfficer({
                organizationName: uniqueName("Firstmap Municipality"),
                concedentName: uniqueName("Firstmap Concedent"),
            });
            const { concessionId: firstConcessionId } =
                await createSpecialLawConcession({
                    concedentOrganizationId: first.organizationId,
                    concessionName: uniqueName("Концесия на първи концедент"),
                });
            await completeSpecialLawConcessionData({
                concessionId: firstConcessionId,
            });
            await forceOpenConcession({ concessionId: firstConcessionId });

            const second = await createConcessionOfficer({
                organizationName: uniqueName("Secondmap Municipality"),
                concedentName: uniqueName("Secondmap Concedent"),
            });
            const { concessionId: secondConcessionId } =
                await createSpecialLawConcession({
                    concedentOrganizationId: second.organizationId,
                    concessionName: uniqueName("Концесия на втори концедент"),
                });
            await completeSpecialLawConcessionData({
                concessionId: secondConcessionId,
            });
            await forceOpenConcession({ concessionId: secondConcessionId });

            // Act
            const result =
                await concessionReadOnlyRepository.findAllForPublicMap();

            // Assert
            const byId = new Map(result.map((pin) => [pin.id, pin] as const));
            const firstPin = byId.get(firstConcessionId);
            const secondPin = byId.get(secondConcessionId);
            expect(firstPin?.status).toBe(ConcessionStatus.Open);
            expect(firstPin?.geoLat).toBe(42.5);
            expect(firstPin?.geoLng).toBe(27.47);
            expect(firstPin?.publicationNumber).not.toBeNull();
            expect(secondPin?.status).toBe(ConcessionStatus.Open);
        });

        it("excludes concessions that have not been published", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Unpublishedmap Municipality"),
                concedentName: uniqueName("Unpublishedmap Concedent"),
            });
            const draft = await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                concessionName: uniqueName("Чернова концесия за картата"),
            });
            const pendingPublication = await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                concessionName: uniqueName("Изчакваща концесия за картата"),
            });
            await completeSpecialLawConcessionData({
                concessionId: pendingPublication.concessionId,
            });
            await beginConcessionPublication({
                concessionId: pendingPublication.concessionId,
            });

            // Act
            const result =
                await concessionReadOnlyRepository.findAllForPublicMap();

            // Assert
            const ids = result.map((pin) => pin.id);
            expect(ids).not.toContain(draft.concessionId);
            expect(ids).not.toContain(pendingPublication.concessionId);
        });
    });
});
