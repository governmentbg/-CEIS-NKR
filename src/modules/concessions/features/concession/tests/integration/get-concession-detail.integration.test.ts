import { describe, expect, it } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { createUuid } from "@/building-blocks/domain/ids";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    createConcessionOfficer,
    createProcedureBornConcession,
    createSpecialLawConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { getConcessionBasicData } from "../../application/get-concession-basic-data/get-concession-basic-data";
import { getConcessionDetail } from "../../application/get-concession-detail/get-concession-detail";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionTestingRepository } from "./concession-testing-repository";

const missingId = "00000000-0000-4000-8000-000000000000";

async function createOwnedSpecialLawConcession(
    concessionName: string,
): Promise<{
    readonly organizationId: string;
    readonly concessionId: string;
}> {
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName("Detail Municipality"),
        concedentName: uniqueName("Detail Beaches Concedent"),
    });
    const { concessionId } = await createSpecialLawConcession({
        concedentOrganizationId: organizationId,
        concessionName,
    });

    return { organizationId, concessionId };
}

async function signInAsForeignOfficer(): Promise<void> {
    await createConcessionOfficer({
        organizationName: uniqueName("Detail Foreign Municipality"),
        concedentName: uniqueName("Detail Foreign Beaches Concedent"),
    });
}

describe("getConcessionDetail", () => {
    describe("success", () => {
        it("returns the shell's view for an officer of the concession's own concedent", async () => {
            // Arrange
            const concessionName = uniqueName("Концесия за морски плаж");
            const { organizationId, concessionId } =
                await createOwnedSpecialLawConcession(concessionName);

            // Act
            const concession = await getConcessionDetail(concessionId);

            // Assert
            expect(concession?.id).toBe(concessionId);
            expect(concession?.concedentOrganizationId).toBe(organizationId);
            expect(concession?.concessionName).toBe(concessionName);
            expect(concession?.law).toBe(ConcessionLaw.Zuchk);
            expect(concession?.status).toBe(ConcessionStatus.Draft);
            expect(concession?.publicationNumber).toBeNull();
            expect(concession?.isMigrated).toBe(false);
        });

        it("carries the migrated flag of a concession the migration loaded", async () => {
            // Arrange
            const { concessionId } = await createOwnedSpecialLawConcession(
                uniqueName("Мигрирана концесия за морски плаж"),
            );
            await concessionTestingRepository.stampMigrated(concessionId);

            // Act
            const concession = await getConcessionDetail(concessionId);

            // Assert
            expect(concession?.isMigrated).toBe(true);
        });

        // The threshold badge renders only for a non-null value, so a
        // special-law concession must carry null rather than a misleading
        // "below the threshold".
        it("carries no European threshold for a special-law concession", async () => {
            // Arrange
            const { concessionId } = await createOwnedSpecialLawConcession(
                uniqueName("Концесия за морски плаж"),
            );

            // Act
            const concession = await getConcessionDetail(concessionId);

            // Assert
            expect(concession?.isAboveEuropeanThreshold).toBeNull();
            expect(concession?.isZkConcession).toBe(false);
            expect(concession?.procedureId).toBeNull();
            expect(concession?.procedurePublicationNumber).toBeNull();
        });

        it("carries the European threshold and the procedure citation for a procedure-born concession", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Detail Zk Municipality"),
                concedentName: uniqueName("Detail Zk Concedent"),
            });
            const { concessionId } = await createProcedureBornConcession({
                concedentOrganizationId: organizationId,
                isAboveEuropeanThreshold: true,
                concessionName: uniqueName("Концесия от процедура"),
            });

            // Act
            const concession = await getConcessionDetail(concessionId);

            // Assert
            expect(concession?.isAboveEuropeanThreshold).toBe(true);
            expect(concession?.isZkConcession).toBe(true);
            expect(concession?.procedureId).not.toBeNull();
        });

        it("returns null for a concession that does not exist", async () => {
            // Arrange
            await createOwnedSpecialLawConcession(
                uniqueName("Концесия за морски плаж"),
            );

            // Act
            const concession = await getConcessionDetail(missingId);

            // Assert
            expect(concession).toBeNull();
        });
    });

    describe("failure", () => {
        it("refuses an officer of another concedent", async () => {
            // Arrange
            const { concessionId } = await createOwnedSpecialLawConcession(
                uniqueName("Концесия за морски плаж"),
            );
            await signInAsForeignOfficer();

            // Act & Assert
            await expect(getConcessionDetail(concessionId)).rejects.toThrow();
        });
    });
});

// Authorization is the basic data page's, which calls
// `concessionAuthorizationService.canManageConcession` before reaching this
// loader; the service's own spec covers refusing a foreign concedent.
describe("getConcessionBasicData", () => {
    describe("success", () => {
        it("returns the whole field set of a concession", async () => {
            // Arrange
            const concessionName = uniqueName("Концесия за морски плаж");
            const { organizationId, concessionId } =
                await createOwnedSpecialLawConcession(concessionName);

            // Act
            const concession = await getConcessionBasicData(concessionId);

            // Assert
            expect(concession?.id).toBe(concessionId);
            expect(concession?.concedentOrganizationId).toBe(organizationId);
            expect(concession?.concessionName).toBe(concessionName);
            expect(concession?.law).toBe(ConcessionLaw.Zuchk);
            expect(concession?.contractEndsOn).toBeNull();
            expect(concession?.contractValueBgn).toBeNull();
        });

        it("returns the BGN originals of a migrated terminated concession", async () => {
            // Arrange
            const { concessionId } = await createOwnedSpecialLawConcession(
                uniqueName("Концесия за морски плаж"),
            );
            const bgnAmounts = {
                estimatedValueBgn: 1_000_000,
                investmentProgramAmountBgn: 100_000,
                minimumConcessionRemunerationBgn: 10_000,
                concessionPaymentsBgn: 5_000,
                contractValueBgn: 2_000_000,
            };
            const serviceWithBgn = {
                key: createUuid(),
                name: "Почистване на плажа",
                cpvCode: "90910000-9",
                priceEur: 5_112.92,
                priceBgn: 10_000,
            };
            const serviceWithoutBgn = {
                key: createUuid(),
                name: "Спасителна служба",
                cpvCode: "75252000-7",
                priceEur: 2_500,
            };
            await concessionTestingRepository.stampBgnAmounts(concessionId, {
                isMigrated: true,
                status: ConcessionStatus.Terminated,
                ...bgnAmounts,
                services: [serviceWithBgn, serviceWithoutBgn],
            });

            // Act
            const concession = await getConcessionBasicData(concessionId);

            // Assert
            expect(concession).toMatchObject(bgnAmounts);
            expect(concession?.services).toEqual([
                serviceWithBgn,
                { ...serviceWithoutBgn, priceBgn: null },
            ]);
        });

        it("returns null for a concession that does not exist", async () => {
            // Arrange
            await createOwnedSpecialLawConcession(
                uniqueName("Концесия за морски плаж"),
            );

            // Act
            const concession = await getConcessionBasicData(missingId);

            // Assert
            expect(concession).toBeNull();
        });
    });
});
