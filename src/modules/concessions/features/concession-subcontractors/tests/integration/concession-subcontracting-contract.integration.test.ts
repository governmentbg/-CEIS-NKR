import { describe, expect, it } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { auditTestingRepository } from "@/tests/integration/audit-testing-repository";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import {
    createConcessionAmendment,
    createOfficerWithSpecialLawConcession,
    forceOpenConcession,
    saveConcessionSubcontractingLists,
} from "../../../../tests/integration/concession-initial-data-factory";
import { createConcessionSubcontractingContractAction } from "../../application/create-concession-subcontracting-contract/create-concession-subcontracting-contract.action";
import { getConcessionSubcontractingContract } from "../../application/get-concession-subcontracting-contract/get-concession-subcontracting-contract";
import { updateConcessionSubcontractingContractAction } from "../../application/update-concession-subcontracting-contract/update-concession-subcontracting-contract.action";
import { ConcessionSubcontractingContractStatus } from "../../domain/concession-subcontracting-contract-status";
import { concessionSubcontractingTestingRepository } from "./concession-subcontracting-testing-repository";

function buildValidContractInput(concessionId: string) {
    return {
        concessionId,
        status: ConcessionSubcontractingContractStatus.Active,
        contractNumber: uniqueName("СП"),
        signedDate: new Date("2026-01-01T00:00:00.000Z"),
        providedToConcedentDate: new Date("2026-01-05T00:00:00.000Z"),
        effectiveDate: new Date("2026-01-10T00:00:00.000Z"),
        termInMonths: 24,
        subcontractorName: uniqueName("Подизпълнител"),
        subcontractorCountryCode: "BGR",
        subcontractorRegister: null,
        subcontractorRegistrationNumber: null,
        subcontractorNamedInApplication: null,
        activityIds: [] as string[],
    };
}

async function createAmendmentConcessionId(): Promise<string> {
    const { concessionId } = await createOfficerWithSpecialLawConcession();
    await forceOpenConcession({ concessionId });

    const { amendmentId } = await createConcessionAmendment({ concessionId });

    return amendmentId;
}

describe("createConcessionSubcontractingContractAction", () => {
    describe("success", () => {
        it.each(["DRAFT", "OPEN", "TERMINATED"] as const)(
            "logs a contract regardless of concession status (%s)",
            async (status) => {
                // Arrange
                const { concessionId } =
                    await createOfficerWithSpecialLawConcession();
                if (status !== "DRAFT") {
                    await forceOpenConcession({ concessionId });
                }
                if (status === "TERMINATED") {
                    await prisma.concession.update({
                        where: { id: concessionId },
                        data: {
                            status: "TERMINATED",
                            terminatedOn: new Date(),
                        },
                    });
                }

                // Act
                const result =
                    await createConcessionSubcontractingContractAction(
                        buildValidContractInput(concessionId),
                    );

                // Assert
                expectSuccessResult(result);
                const row =
                    await concessionSubcontractingTestingRepository.findContractById(
                        result.value.contractId,
                    );
                expect(row?.concessionId).toBe(concessionId);
            },
        );

        it("links the selected activities and stores the term in months", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            const { activityIds } = await saveConcessionSubcontractingLists({
                concessionId,
                activities: [uniqueName("Строителство")],
            });
            const termInMonths = 18;

            // Act
            const result = await createConcessionSubcontractingContractAction({
                ...buildValidContractInput(concessionId),
                termInMonths,
                activityIds: [...activityIds],
            });

            // Assert
            expectSuccessResult(result);
            const row =
                await concessionSubcontractingTestingRepository.findContractById(
                    result.value.contractId,
                );
            expect(row?.activities.map((entry) => entry.activityId)).toEqual(
                activityIds,
            );
            expect(row?.termInMonths).toBe(termInMonths);
        });
    });

    describe("failure", () => {
        it("returns not_found for an amendment's concessionId and saves nothing", async () => {
            // Arrange
            const amendmentId = await createAmendmentConcessionId();

            // Act
            const result = await createConcessionSubcontractingContractAction(
                buildValidContractInput(amendmentId),
            );

            // Assert
            expectFailureResult(result, { kind: "not_found" });
            const contractCount =
                await prisma.concessionSubcontractingContract.count({
                    where: { concessionId: amendmentId },
                });
            expect(contractCount).toBe(0);
        });

        it("rejects an activity id that does not belong to the concession", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();

            // Act
            const result = await createConcessionSubcontractingContractAction({
                ...buildValidContractInput(concessionId),
                activityIds: [createUuid()],
            });

            // Assert
            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["activityIds"]],
            });
        });

        it("rejects a term that is not a whole number of months and saves nothing", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();

            // Act
            const result = await createConcessionSubcontractingContractAction({
                ...buildValidContractInput(concessionId),
                termInMonths: 1.5,
            });

            // Assert
            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["termInMonths"]],
            });
            const contracts =
                await concessionSubcontractingTestingRepository.findContractsByConcessionId(
                    concessionId,
                );
            expect(contracts).toHaveLength(0);
        });

        it("rejects an effective date before the date provided to the concedent", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();

            // Act
            const result = await createConcessionSubcontractingContractAction({
                ...buildValidContractInput(concessionId),
                providedToConcedentDate: new Date("2026-01-10T00:00:00.000Z"),
                effectiveDate: new Date("2026-01-05T00:00:00.000Z"),
            });

            // Assert
            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["effectiveDate"]],
            });
        });
    });
});

describe("updateConcessionSubcontractingContractAction", () => {
    describe("success", () => {
        it("replaces every field and re-syncs the linked activities", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            const {
                activityIds: [firstActivityId, secondActivityId],
            } = await saveConcessionSubcontractingLists({
                concessionId,
                activities: [
                    uniqueName("Строителство"),
                    uniqueName("Проектиране"),
                ],
            });

            const createResult =
                await createConcessionSubcontractingContractAction({
                    ...buildValidContractInput(concessionId),
                    activityIds: [firstActivityId as string],
                });
            expectSuccessResult(createResult);
            const updatedContractNumber = uniqueName("СП-изменен");
            const updatedTermInMonths = 36;

            // Act
            const updateResult =
                await updateConcessionSubcontractingContractAction({
                    ...buildValidContractInput(concessionId),
                    contractId: createResult.value.contractId,
                    contractNumber: updatedContractNumber,
                    status: ConcessionSubcontractingContractStatus.Terminated,
                    termInMonths: updatedTermInMonths,
                    activityIds: [secondActivityId as string],
                });

            // Assert
            expectSuccessResult(updateResult);
            const row =
                await concessionSubcontractingTestingRepository.findContractById(
                    createResult.value.contractId,
                );
            expect(row?.contractNumber).toBe(updatedContractNumber);
            expect(row?.status).toBe(
                ConcessionSubcontractingContractStatus.Terminated,
            );
            expect(row?.termInMonths).toBe(updatedTermInMonths);
            expect(row?.activities.map((entry) => entry.activityId)).toEqual([
                secondActivityId,
            ]);
        });
    });
});

describe("getConcessionSubcontractingContract", () => {
    describe("success", () => {
        it("returns the contract for its own concession", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            const createResult =
                await createConcessionSubcontractingContractAction(
                    buildValidContractInput(concessionId),
                );
            expectSuccessResult(createResult);

            // Act
            const contract = await getConcessionSubcontractingContract(
                concessionId,
                createResult.value.contractId,
            );

            // Assert
            expect(contract?.id).toBe(createResult.value.contractId);
        });

        it("returns null for a contract that belongs to another concession", async () => {
            // Arrange
            const { concessionId: ownerConcessionId } =
                await createOfficerWithSpecialLawConcession();
            const createResult =
                await createConcessionSubcontractingContractAction(
                    buildValidContractInput(ownerConcessionId),
                );
            expectSuccessResult(createResult);
            const { concessionId: otherConcessionId } =
                await createOfficerWithSpecialLawConcession();

            // Act
            const contract = await getConcessionSubcontractingContract(
                otherConcessionId,
                createResult.value.contractId,
            );

            // Assert
            expect(contract).toBeNull();
        });
    });
});

describe("removing a list entry drops it off every contract that selected it", () => {
    describe("success", () => {
        it("drops the join rows when Section 1 is saved without the activity", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            const { activityIds } = await saveConcessionSubcontractingLists({
                concessionId,
                activities: [uniqueName("Строителство")],
            });
            const contractResult =
                await createConcessionSubcontractingContractAction({
                    ...buildValidContractInput(concessionId),
                    activityIds: [...activityIds],
                });
            expectSuccessResult(contractResult);
            const contractBefore =
                await concessionSubcontractingTestingRepository.findContractById(
                    contractResult.value.contractId,
                );
            const contractActivityIds = (contractBefore?.activities ?? []).map(
                (contractActivity) => contractActivity.id,
            );

            // Act
            await saveConcessionSubcontractingLists({ concessionId });

            // Assert
            const row =
                await concessionSubcontractingTestingRepository.findContractById(
                    contractResult.value.contractId,
                );
            expect(row?.activities).toHaveLength(0);
            const auditedContractActivityIds =
                await auditTestingRepository.findDeletedEntityIds(
                    "ConcessionSubcontractingContractActivity",
                    contractActivityIds,
                );
            expect(auditedContractActivityIds).toEqual(contractActivityIds);
        });
    });
});
