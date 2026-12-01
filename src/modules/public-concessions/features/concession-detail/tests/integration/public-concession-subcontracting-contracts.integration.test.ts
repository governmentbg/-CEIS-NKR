import { describe, expect, it } from "vitest";

import {
    attachConcessionSubcontractingContract,
    createConcessionOfficer,
    createProcedureBornConcession,
    createRegisteredConcession,
    forceOpenConcession,
    saveConcessionSubcontractingLists,
} from "@/tests/integration/public-concession-detail-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { PublicConcessionSubcontractingContractStatus } from "../../domain/public-concession-detail-query";
import { publicConcessionDetailReadOnlyRepository } from "../../infrastructure/public-concession-detail-read-only-repository";

const openedAt = new Date("2024-05-01T10:00:00.000Z");

let sequence = 9000;

async function createOfficer(label: string): Promise<string> {
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName(`PCSC ${label} Org`),
        concedentName: uniqueName(`PCSC ${label} Conc`),
    });

    return organizationId;
}

function buildContractInput(concessionId: string) {
    return {
        concessionId,
        status: PublicConcessionSubcontractingContractStatus.Active,
        contractNumber: uniqueName("СП"),
        signedDate: new Date("2025-03-01T00:00:00.000Z"),
        providedToConcedentDate: new Date("2025-03-05T00:00:00.000Z"),
        effectiveDate: new Date("2025-03-10T00:00:00.000Z"),
        termInMonths: 24,
        subcontractorName: uniqueName("Подизпълнител"),
        subcontractorCountryCode: null,
        subcontractorRegister: null,
        subcontractorRegistrationNumber: null,
        subcontractorNamedInApplication: null,
        activityIds: [] as string[],
    };
}

describe("publicConcessionDetailReadOnlyRepository.findSubcontractingContractsById", () => {
    describe("success", () => {
        it("lists every contract by signing date with its activities, without the registration number", async () => {
            // Arrange
            sequence += 1;
            const concedentOrganizationId = await createOfficer("Listing");
            const { concessionId } = await createRegisteredConcession({
                concedentOrganizationId,
                concessionName: uniqueName("Концесия Listing"),
                openedAt,
                sequence,
            });
            const activity = uniqueName("Строителство");
            const { activityIds } = await saveConcessionSubcontractingLists({
                concessionId,
                activities: [activity],
            });
            const terminatedContract = {
                ...buildContractInput(concessionId),
                status: PublicConcessionSubcontractingContractStatus.Terminated,
                signedDate: new Date("2025-06-01T00:00:00.000Z"),
                providedToConcedentDate: new Date("2025-06-02T00:00:00.000Z"),
                effectiveDate: new Date("2025-06-03T00:00:00.000Z"),
            };
            const activeContract = {
                ...buildContractInput(concessionId),
                subcontractorCountryCode: "BGR",
                subcontractorRegister: "Търговски регистър",
                subcontractorRegistrationNumber: "8001010000",
                subcontractorNamedInApplication: true,
                activityIds: [...activityIds],
            };
            const { contractId: terminatedContractId } =
                await attachConcessionSubcontractingContract(
                    terminatedContract,
                );
            const { contractId: activeContractId } =
                await attachConcessionSubcontractingContract(activeContract);

            // Act
            const contracts =
                await publicConcessionDetailReadOnlyRepository.findSubcontractingContractsById(
                    concessionId,
                );

            // Assert
            expect(contracts).toEqual([
                {
                    id: activeContractId,
                    status: activeContract.status,
                    contractNumber: activeContract.contractNumber,
                    signedDate: activeContract.signedDate,
                    providedToConcedentDate:
                        activeContract.providedToConcedentDate,
                    effectiveDate: activeContract.effectiveDate,
                    termInMonths: activeContract.termInMonths,
                    subcontractorName: activeContract.subcontractorName,
                    subcontractorCountryCode:
                        activeContract.subcontractorCountryCode,
                    subcontractorRegister: activeContract.subcontractorRegister,
                    subcontractorNamedInApplication:
                        activeContract.subcontractorNamedInApplication,
                    activities: [activity],
                },
                {
                    id: terminatedContractId,
                    status: terminatedContract.status,
                    contractNumber: terminatedContract.contractNumber,
                    signedDate: terminatedContract.signedDate,
                    providedToConcedentDate:
                        terminatedContract.providedToConcedentDate,
                    effectiveDate: terminatedContract.effectiveDate,
                    termInMonths: terminatedContract.termInMonths,
                    subcontractorName: terminatedContract.subcontractorName,
                    subcontractorCountryCode: null,
                    subcontractorRegister: null,
                    subcontractorNamedInApplication: null,
                    activities: [],
                },
            ]);
        });

        it("leaves the contracts of a concession that is not public out", async () => {
            // Arrange
            const concedentOrganizationId = await createOfficer("Hidden");
            const { concessionId } = await createProcedureBornConcession({
                concedentOrganizationId,
                concessionName: uniqueName("Концесия Hidden"),
                isAboveEuropeanThreshold: false,
            });
            await attachConcessionSubcontractingContract(
                buildContractInput(concessionId),
            );

            // Act
            const contracts =
                await publicConcessionDetailReadOnlyRepository.findSubcontractingContractsById(
                    concessionId,
                );

            // Assert
            expect(contracts).toEqual([]);
        });

        it("leaves the contracts of an opened concession without a published award notice out", async () => {
            // Arrange
            sequence += 1;
            const concedentOrganizationId = await createOfficer("NoNotice");
            const { concessionId } = await createProcedureBornConcession({
                concedentOrganizationId,
                concessionName: uniqueName("Концесия NoNotice"),
                isAboveEuropeanThreshold: false,
            });
            await forceOpenConcession({ concessionId, sequence });
            await attachConcessionSubcontractingContract(
                buildContractInput(concessionId),
            );

            // Act
            const contracts =
                await publicConcessionDetailReadOnlyRepository.findSubcontractingContractsById(
                    concessionId,
                );

            // Assert
            expect(contracts).toEqual([]);
        });
    });
});
