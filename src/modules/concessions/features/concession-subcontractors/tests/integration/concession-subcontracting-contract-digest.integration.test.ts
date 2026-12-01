import { describe, expect, it } from "vitest";

import { expectSuccessResult } from "@/tests/default-assertions";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import {
    attachConcessionPublication,
    attachConcessionSubcontractingContract,
    createOfficerWithSpecialLawConcession,
    forceOpenConcession,
    markConcessionPublicationPublished,
    saveConcessionSubcontractingLists,
} from "../../../../tests/integration/concession-initial-data-factory";
import { concessionReadOnlyRepository } from "../../../concession/infrastructure/concession-read-only-repository";
import { updateConcessionSubcontractingInfoAction } from "../../application/update-concession-subcontracting-info/update-concession-subcontracting-info.action";
import { ConcessionSubcontractingContractStatus } from "../../domain/concession-subcontracting-contract-status";
import { concessionSubcontractingTestingRepository } from "./concession-subcontracting-testing-repository";

async function createPublicConcession(): Promise<string> {
    const { concessionId } = await createOfficerWithSpecialLawConcession();
    const { concessionPublicationId } = await attachConcessionPublication({
        concessionId,
    });
    await markConcessionPublicationPublished({ concessionPublicationId });
    await forceOpenConcession({ concessionId });

    return concessionId;
}

async function attachContract(
    concessionId: string,
    selection: {
        readonly activityIds?: readonly string[];
    } = {},
): Promise<string> {
    const { contractId } = await attachConcessionSubcontractingContract({
        concessionId,
        status: ConcessionSubcontractingContractStatus.Active,
        contractNumber: uniqueName("СП"),
        signedDate: new Date("2026-01-01T00:00:00.000Z"),
        providedToConcedentDate: new Date("2026-01-05T00:00:00.000Z"),
        effectiveDate: new Date("2026-01-10T00:00:00.000Z"),
        termInMonths: 24,
        subcontractorName: uniqueName("Подизпълнител"),
        subcontractorCountryCode: null,
        subcontractorRegister: null,
        subcontractorRegistrationNumber: null,
        subcontractorNamedInApplication: null,
        activityIds: [...(selection.activityIds ?? [])],
    });

    return contractId;
}

async function findContractUpdatedAt(contractId: string): Promise<Date> {
    const contract =
        await concessionSubcontractingTestingRepository.findContractById(
            contractId,
        );
    if (!contract) {
        throw new Error(`Expected contract ${contractId} to exist.`);
    }

    return contract.updatedAt;
}

// The digest also reads the concession's own row and its notices, so each spec
// shows those writes fall before the window it measures: otherwise a write in
// the same millisecond would report the concession without the contract.
async function findLatestConcessionWriteAt(concessionId: string) {
    const concession =
        await concessionSubcontractingTestingRepository.findConcessionWriteTimes(
            concessionId,
        );

    return Math.max(
        concession.updatedAt.getTime(),
        ...concession.publications.map((publication) =>
            publication.updatedAt.getTime(),
        ),
    );
}

function findChangedInMillisecondFrom(concessionId: string, updatedFrom: Date) {
    return concessionReadOnlyRepository.findChangedPubliclyVisible(
        [concessionId],
        updatedFrom,
        new Date(updatedFrom.getTime() + 1),
    );
}

describe("concessionReadOnlyRepository.findChangedPubliclyVisible", () => {
    describe("success", () => {
        it("reports a concession whose subcontracting contract changed in the window", async () => {
            // Arrange
            const concessionId = await createPublicConcession();
            const contractId = await attachContract(concessionId);
            const updatedFrom = await findContractUpdatedAt(contractId);
            const latestConcessionWriteAt =
                await findLatestConcessionWriteAt(concessionId);

            // Act
            const result = await findChangedInMillisecondFrom(
                concessionId,
                updatedFrom,
            );

            // Assert
            expect(latestConcessionWriteAt).toBeLessThan(updatedFrom.getTime());
            expect(result.map((concession) => concession.id)).toEqual([
                concessionId,
            ]);
        });

        it("reports a concession whose contract's selected activity was renamed in the window", async () => {
            // Arrange
            const concessionId = await createPublicConcession();
            const { activityIds } = await saveConcessionSubcontractingLists({
                concessionId,
                activities: [uniqueName("Строителство")],
            });
            const contractId = await attachContract(concessionId, {
                activityIds,
            });
            const createdAt = await findContractUpdatedAt(contractId);
            expectSuccessResult(
                await updateConcessionSubcontractingInfoAction({
                    concessionId,
                    conditionsOnSubcontracting: null,
                    participantDeclaredSubcontractorsInApplication: null,
                    applicationSpecifiesNamedSubcontractors: null,
                    subcontractedSharePercentage: null,
                    activities: activityIds.map((id) => ({
                        id,
                        value: uniqueName("Проектиране"),
                    })),
                }),
            );
            const updatedFrom = await findContractUpdatedAt(contractId);
            const latestConcessionWriteAt =
                await findLatestConcessionWriteAt(concessionId);

            // Act
            const result = await findChangedInMillisecondFrom(
                concessionId,
                updatedFrom,
            );

            // Assert
            expect(createdAt.getTime()).toBeLessThan(updatedFrom.getTime());
            expect(latestConcessionWriteAt).toBeLessThan(updatedFrom.getTime());
            expect(result.map((concession) => concession.id)).toEqual([
                concessionId,
            ]);
        });

        it("reports a concession whose contract's selected activity was removed in the window", async () => {
            // Arrange
            const concessionId = await createPublicConcession();
            const { activityIds } = await saveConcessionSubcontractingLists({
                concessionId,
                activities: [uniqueName("Строителство")],
            });
            const contractId = await attachContract(concessionId, {
                activityIds,
            });
            const createdAt = await findContractUpdatedAt(contractId);
            await saveConcessionSubcontractingLists({ concessionId });
            const updatedFrom = await findContractUpdatedAt(contractId);
            const latestConcessionWriteAt =
                await findLatestConcessionWriteAt(concessionId);

            // Act
            const result = await findChangedInMillisecondFrom(
                concessionId,
                updatedFrom,
            );

            // Assert
            expect(createdAt.getTime()).toBeLessThan(updatedFrom.getTime());
            expect(latestConcessionWriteAt).toBeLessThan(updatedFrom.getTime());
            expect(result.map((concession) => concession.id)).toEqual([
                concessionId,
            ]);
        });
    });
});
