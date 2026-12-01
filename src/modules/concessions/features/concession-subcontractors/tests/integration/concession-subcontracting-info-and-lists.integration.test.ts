import { describe, expect, it } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import {
    createConcessionAmendment,
    createOfficerWithSpecialLawConcession,
    forceOpenConcession,
    saveConcessionSubcontractingLists,
} from "../../../../tests/integration/concession-initial-data-factory";
import { createConcessionSubcontractingContractAction } from "../../application/create-concession-subcontracting-contract/create-concession-subcontracting-contract.action";
import { getConcessionSubcontractingListUsageAction } from "../../application/get-concession-subcontracting-list-usage/get-concession-subcontracting-list-usage.action";
import { updateConcessionSubcontractingInfoAction } from "../../application/update-concession-subcontracting-info/update-concession-subcontracting-info.action";
import { ConcessionSubcontractingContractStatus } from "../../domain/concession-subcontracting-contract-status";
import { concessionSubcontractingTestingRepository } from "./concession-subcontracting-testing-repository";

async function createAmendmentConcessionId(): Promise<string> {
    const { concessionId } = await createOfficerWithSpecialLawConcession();
    await forceOpenConcession({ concessionId });

    const { amendmentId } = await createConcessionAmendment({ concessionId });

    return amendmentId;
}

function emptyInfo(concessionId: string) {
    return {
        concessionId,
        conditionsOnSubcontracting: null,
        participantDeclaredSubcontractorsInApplication: null,
        applicationSpecifiesNamedSubcontractors: null,
        subcontractedSharePercentage: null,
        activities: [],
    };
}

async function createContractSelecting(options: {
    readonly concessionId: string;
    readonly activityIds: readonly string[];
}): Promise<{ readonly contractId: string; readonly contractNumber: string }> {
    const contractNumber = uniqueName("СП");
    const result = await createConcessionSubcontractingContractAction({
        concessionId: options.concessionId,
        status: ConcessionSubcontractingContractStatus.Active,
        contractNumber,
        signedDate: new Date("2026-01-01T00:00:00.000Z"),
        providedToConcedentDate: new Date("2026-01-05T00:00:00.000Z"),
        effectiveDate: new Date("2026-01-10T00:00:00.000Z"),
        termInMonths: 24,
        subcontractorName: uniqueName("Подизпълнител"),
        subcontractorCountryCode: "BGR",
        subcontractorRegister: null,
        subcontractorRegistrationNumber: null,
        subcontractorNamedInApplication: null,
        activityIds: [...options.activityIds],
    });
    expectSuccessResult(result);

    return { contractId: result.value.contractId, contractNumber };
}

describe("updateConcessionSubcontractingInfoAction", () => {
    describe("success", () => {
        it.each(["DRAFT", "OPEN", "TERMINATED"] as const)(
            "creates the Section 1 row on first save regardless of concession status (%s)",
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
                const conditionsOnSubcontracting = uniqueName(
                    "Условия за подизпълнение",
                );
                const subcontractedSharePercentage = 33.33;

                // Act
                const result = await updateConcessionSubcontractingInfoAction({
                    ...emptyInfo(concessionId),
                    conditionsOnSubcontracting,
                    participantDeclaredSubcontractorsInApplication: true,
                    applicationSpecifiesNamedSubcontractors: false,
                    subcontractedSharePercentage,
                });

                // Assert
                expectSuccessResult(result);
                const row =
                    await concessionSubcontractingTestingRepository.findByConcessionId(
                        concessionId,
                    );
                expect(row?.conditionsOnSubcontracting).toBe(
                    conditionsOnSubcontracting,
                );
                expect(
                    row?.participantDeclaredSubcontractorsInApplication,
                ).toBe(true);
                expect(row?.applicationSpecifiesNamedSubcontractors).toBe(
                    false,
                );
                expect(row?.subcontractedSharePercentage?.toNumber()).toBe(
                    subcontractedSharePercentage,
                );
            },
        );

        it("adds, updates and removes activities in one save", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            const {
                activityIds: [keptActivityId, removedActivityId],
            } = await saveConcessionSubcontractingLists({
                concessionId,
                activities: [
                    uniqueName("Строителство"),
                    uniqueName("Проектиране"),
                ],
            });
            const updatedActivity = uniqueName("Поддръжка");
            const addedActivity = uniqueName("Охрана");

            // Act
            const result = await updateConcessionSubcontractingInfoAction({
                ...emptyInfo(concessionId),
                activities: [
                    { id: keptActivityId as string, value: updatedActivity },
                    { id: null, value: addedActivity },
                ],
            });

            // Assert
            expectSuccessResult(result);
            const row =
                await concessionSubcontractingTestingRepository.findByConcessionId(
                    concessionId,
                );
            expect(row?.activities.map((activity) => activity.value)).toEqual([
                updatedActivity,
                addedActivity,
            ]);
            expect(row?.activities[0]?.id).toBe(keptActivityId);
            expect(
                row?.activities.some(
                    (activity) => activity.id === removedActivityId,
                ),
            ).toBe(false);
            expect(result.value.activities.map((entry) => entry.id)).toEqual(
                row?.activities.map((activity) => activity.id),
            );
        });
    });

    describe("failure", () => {
        it("returns not_found for an amendment's concessionId and saves nothing", async () => {
            // Arrange
            const amendmentId = await createAmendmentConcessionId();

            // Act
            const result = await updateConcessionSubcontractingInfoAction({
                ...emptyInfo(amendmentId),
                conditionsOnSubcontracting: uniqueName("Условия за изменение"),
                activities: [{ id: null, value: uniqueName("Строителство") }],
            });

            // Assert
            expectFailureResult(result, { kind: "not_found" });
            const row =
                await concessionSubcontractingTestingRepository.findByConcessionId(
                    amendmentId,
                );
            expect(row).toBeNull();
        });

        it("returns an indexed validation issue for every empty row and saves nothing", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();

            // Act
            const result = await updateConcessionSubcontractingInfoAction({
                ...emptyInfo(concessionId),
                activities: [
                    { id: null, value: uniqueName("Строителство") },
                    { id: null, value: "   " },
                    { id: null, value: "" },
                ],
            });

            // Assert
            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [
                    ["activities", 1, "value"],
                    ["activities", 2, "value"],
                ],
            });
            const row =
                await concessionSubcontractingTestingRepository.findByConcessionId(
                    concessionId,
                );
            expect(row).toBeNull();
        });

        it("rejects a share percentage above 100 and saves nothing", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();

            // Act
            const result = await updateConcessionSubcontractingInfoAction({
                ...emptyInfo(concessionId),
                subcontractedSharePercentage: 100.01,
            });

            // Assert
            expectFailureResult(result, {
                kind: "validation",
                issuePaths: [["subcontractedSharePercentage"]],
            });
            const row =
                await concessionSubcontractingTestingRepository.findByConcessionId(
                    concessionId,
                );
            expect(row).toBeNull();
        });

        it("returns not_found for an activity id that does not belong to the concession", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();

            // Act
            const result = await updateConcessionSubcontractingInfoAction({
                ...emptyInfo(concessionId),
                activities: [{ id: createUuid(), value: "Проектиране" }],
            });

            // Assert
            expectFailureResult(result, { kind: "not_found" });
        });
    });
});

describe("getConcessionSubcontractingListUsageAction", () => {
    describe("success", () => {
        it("returns each contract that selected any of the given activities once", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            const { activityIds } = await saveConcessionSubcontractingLists({
                concessionId,
                activities: [
                    uniqueName("Строителство"),
                    uniqueName("Проектиране"),
                ],
            });
            const { contractId, contractNumber } =
                await createContractSelecting({
                    concessionId,
                    activityIds,
                });
            await createContractSelecting({
                concessionId,
                activityIds: [],
            });

            // Act
            const result = await getConcessionSubcontractingListUsageAction({
                concessionId,
                activityIds: [...activityIds],
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual([{ contractId, contractNumber }]);
        });

        it("returns no contracts for entries of another concession", async () => {
            // Arrange
            const other = await createOfficerWithSpecialLawConcession();
            const { activityIds } = await saveConcessionSubcontractingLists({
                concessionId: other.concessionId,
                activities: [uniqueName("Строителство")],
            });
            await createContractSelecting({
                concessionId: other.concessionId,
                activityIds,
            });
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();

            // Act
            const result = await getConcessionSubcontractingListUsageAction({
                concessionId,
                activityIds: [...activityIds],
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual([]);
        });
    });

    describe("failure", () => {
        it("returns not_found for an amendment's concessionId", async () => {
            // Arrange
            const amendmentId = await createAmendmentConcessionId();

            // Act
            const result = await getConcessionSubcontractingListUsageAction({
                concessionId: amendmentId,
                activityIds: [createUuid()],
            });

            // Assert
            expectFailureResult(result, { kind: "not_found" });
        });
    });
});
