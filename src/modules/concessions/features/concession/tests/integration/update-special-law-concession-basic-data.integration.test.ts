import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import {
    ConcessionLaw,
    type SpecialConcessionLaw,
} from "@/building-blocks/domain/concession-law";
import { failureKind } from "@/building-blocks/domain/result";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    beginConcessionPublication,
    completeSpecialLawConcessionData,
    createConcessionOfficer,
    createProcedureBornConcession,
    createSpecialLawConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { updateSpecialLawConcessionBasicDataAction } from "../../application/update-special-law-concession-basic-data/update-special-law-concession-basic-data.action";
import type { UpdateSpecialLawConcessionBasicDataFormInput } from "../../application/update-special-law-concession-basic-data/update-special-law-concession-basic-data.validation";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionRepository } from "../../infrastructure/concession-repository";

const geoLat = 42.5;
const geoLng = 27.47;

// What a special-law register may still hold in its hidden columns from before
// its data moved into the publication forms; the special-law save never
// writes them (docs/adr/0037-special-law-concession-basic-data-reduction.md).
const staleContractValueEur = 990_000;
const staleConcessionaireName = "Остарял концесионер ЕООД";

async function createSpecialLawDraft(
    law: SpecialConcessionLaw = ConcessionLaw.Zuchk,
): Promise<{ readonly concessionId: string }> {
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName("Special Law Update Municipality"),
        concedentName: uniqueName("Special Law Update Concedent"),
    });

    return createSpecialLawConcession({
        concedentOrganizationId: organizationId,
        law,
        concessionName: uniqueName("Концесия по специален закон"),
    });
}

function buildRequest(
    concessionId: string,
    overrides: Partial<UpdateSpecialLawConcessionBasicDataFormInput> = {},
): UpdateSpecialLawConcessionBasicDataFormInput {
    return {
        concessionId,
        concessionName: uniqueName("Обновена концесия по специален закон"),
        concedentName: "Кмет на община Тестово",
        geoLat,
        geoLng,
        ...overrides,
    };
}

async function findConcession(concessionId: string) {
    const concession = await concessionRepository.findById(concessionId);
    if (!concession) {
        throw new Error(`Expected concession ${concessionId} to exist.`);
    }

    return concession;
}

describe("updateSpecialLawConcessionBasicDataAction", () => {
    describe("success", () => {
        it.each([
            ConcessionLaw.Zuchk,
            ConcessionLaw.Zpb,
            ConcessionLaw.Zv,
        ] as const)(
            "records the name and the point on the map of a %s draft",
            async (law) => {
                // Arrange
                const { concessionId } = await createSpecialLawDraft(law);
                const request = buildRequest(concessionId);

                // Act
                const result =
                    await updateSpecialLawConcessionBasicDataAction(request);

                // Assert
                expectSuccessResult(result);
                const persisted = await findConcession(concessionId);
                expect(persisted.concessionName).toBe(request.concessionName);
                expect(persisted.geoLat).toBe(geoLat);
                expect(persisted.geoLng).toBe(geoLng);
            },
        );

        it("trims the name and accepts a draft without a point on the map yet", async () => {
            // Arrange
            const { concessionId } = await createSpecialLawDraft();
            const concessionName = uniqueName("Концесия за морски плаж");

            // Act
            const result = await updateSpecialLawConcessionBasicDataAction(
                buildRequest(concessionId, {
                    concessionName: `  ${concessionName}  `,
                    geoLat: null,
                    geoLng: null,
                }),
            );

            // Assert
            expectSuccessResult(result);
            const persisted = await findConcession(concessionId);
            expect(persisted.concessionName).toBe(concessionName);
            expect(persisted.geoLat).toBeNull();
            expect(persisted.geoLng).toBeNull();
        });

        it("ignores a hidden field sent alongside the ones it accepts and leaves the hidden columns as they were", async () => {
            // Arrange
            const { concessionId } = await createSpecialLawDraft();
            await prisma.concession.update({
                where: { id: concessionId },
                data: {
                    contractValueEur: staleContractValueEur,
                    concessionaireName: staleConcessionaireName,
                },
            });
            const request = {
                ...buildRequest(concessionId),
                contractValueEur: 1_250_000,
                concessionaireName: "Морски плажове ЕООД",
            } as UpdateSpecialLawConcessionBasicDataFormInput;

            // Act
            const result =
                await updateSpecialLawConcessionBasicDataAction(request);

            // Assert
            expectSuccessResult(result);
            const persisted = await findConcession(concessionId);
            expect(persisted.concessionName).toBe(request.concessionName);
            expect(persisted.contractValueEur).toBe(staleContractValueEur);
            expect(persisted.concessionaireName).toBe(staleConcessionaireName);
        });
    });

    describe("failure", () => {
        it("refuses a ЗК concession, whose basic data has its own save, and persists nothing", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName(
                    "Special Law Update Zk Municipality",
                ),
                concedentName: uniqueName("Special Law Update Zk Concedent"),
            });
            const { concessionId } = await createProcedureBornConcession({
                concedentOrganizationId: organizationId,
                isAboveEuropeanThreshold: false,
            });
            const { concessionName } = await findConcession(concessionId);

            // Act
            const result = await updateSpecialLawConcessionBasicDataAction(
                buildRequest(concessionId),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors
                    .specialLawConcessionRequiresDedicatedUpdate,
            );
            const persisted = await findConcession(concessionId);
            expect(persisted.concessionName).toBe(concessionName);
            expect(persisted.geoLat).toBeNull();
        });

        it("rejects a name below the minimum length and coordinates out of range, and persists nothing", async () => {
            // Arrange
            const { concessionId } = await createSpecialLawDraft();
            const { concessionName } = await findConcession(concessionId);

            // Act
            const result = await updateSpecialLawConcessionBasicDataAction(
                buildRequest(concessionId, {
                    concessionName: "Плаж",
                    geoLat: 91,
                    geoLng: -181,
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["concessionName"], ["geoLat"], ["geoLng"]],
            });
            const persisted = await findConcession(concessionId);
            expect(persisted.concessionName).toBe(concessionName);
            expect(persisted.geoLat).toBeNull();
            expect(persisted.geoLng).toBeNull();
        });

        it("refuses a concession that has left draft for publication and persists nothing", async () => {
            // Arrange
            const { concessionId } = await createSpecialLawDraft();
            await completeSpecialLawConcessionData({ concessionId });
            await beginConcessionPublication({ concessionId });
            const { concessionName } = await findConcession(concessionId);

            // Act
            const result = await updateSpecialLawConcessionBasicDataAction(
                buildRequest(concessionId),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.errors.notInDraftStatus,
            );
            const persisted = await findConcession(concessionId);
            expect(persisted.status).toBe(ConcessionStatus.PendingPublication);
            expect(persisted.concessionName).toBe(concessionName);
        });

        it("refuses an officer of another concedent and persists nothing", async () => {
            // Arrange
            const { concessionId } = await createSpecialLawDraft();
            const { concessionName } = await findConcession(concessionId);
            await createConcessionOfficer({
                organizationName: uniqueName(
                    "Special Law Update Foreign Municipality",
                ),
                concedentName: uniqueName(
                    "Special Law Update Foreign Concedent",
                ),
            });

            // Act & Assert
            await expect(
                updateSpecialLawConcessionBasicDataAction(
                    buildRequest(concessionId),
                ),
            ).rejects.toThrow();
            const persisted = await findConcession(concessionId);
            expect(persisted.concessionName).toBe(concessionName);
            expect(persisted.geoLat).toBeNull();
        });
    });
});
