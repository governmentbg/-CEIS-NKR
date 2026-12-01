import { afterEach, describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { applicationLogOperationType } from "@/building-blocks/application-log";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    createConcessionAmendment,
    createConcessionOfficer,
    createSpecialLawConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { createConcessionTerminationInfoAction } from "../../application/create-concession-termination-info/create-concession-termination-info.action";
import { ConcessionTerminationInfoStatus } from "../../domain/concession-termination-info-status";
import { concessionTerminationInfoRepository } from "../../infrastructure/concession-termination-info-repository";
import {
    attachPublishedZpbForm,
    createOpenConcessionForTerminationInfo,
    createTerminationInfo,
} from "./concession-termination-info-initial-data-factory";
import { concessionTerminationInfoTestingRepository } from "./concession-termination-info-testing-repository";

const errors = str.concessions.errors;

describe("createConcessionTerminationInfoAction", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe("success", () => {
        it("creates a ЗПБ draft prefilled from the published Формуляр", async () => {
            // Arrange
            const { concessionId } =
                await createOpenConcessionForTerminationInfo(ConcessionLaw.Zpb);
            const depositName = "Находище „Черни връх“";
            const resourceType = "пясък и чакъл";
            await attachPublishedZpbForm({
                concessionId,
                values: {
                    "deposit.description#0": depositName,
                    "deposit.hasSection#0": "yes",
                    "deposit.sections.description#0.0": "Север",
                    "deposit.sections.description#0.1": "Юг",
                    "subsurfaceResourceGroup#0": "constructionMaterials",
                    "subsurfaceResourceType#0": resourceType,
                },
                repeatableInstances: { "deposit.sections#0": 2 },
            });

            // Act
            const result = await createConcessionTerminationInfoAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(result);
            const row =
                await concessionTerminationInfoTestingRepository.findById(
                    result.value.terminationInfoId,
                );
            expect(row).toMatchObject({
                concessionId,
                law: ConcessionLaw.Zpb,
                status: ConcessionTerminationInfoStatus.Draft,
                depositName,
                depositSections: "Север, Юг",
                resourceType,
            });
            expect(
                await concessionTerminationInfoTestingRepository.findApplicationLogOperationTypes(
                    result.value.terminationInfoId,
                ),
            ).toEqual([
                applicationLogOperationType.createConcessionTerminationInfo,
            ]);
        });

        it("creates a ЗПБ draft without a prefill when no Формуляр was published", async () => {
            // Arrange
            const { concessionId } =
                await createOpenConcessionForTerminationInfo(ConcessionLaw.Zpb);

            // Act
            const result = await createConcessionTerminationInfoAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(result);
            const row =
                await concessionTerminationInfoTestingRepository.findById(
                    result.value.terminationInfoId,
                );
            expect(row).toMatchObject({
                depositName: null,
                depositSections: null,
                resourceType: null,
            });
        });

        it("creates a ЗУЧК draft", async () => {
            // Arrange
            const { concessionId } =
                await createOpenConcessionForTerminationInfo(
                    ConcessionLaw.Zuchk,
                );

            // Act
            const result = await createConcessionTerminationInfoAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(result);
            const row =
                await concessionTerminationInfoTestingRepository.findById(
                    result.value.terminationInfoId,
                );
            expect(row).toMatchObject({
                concessionId,
                law: ConcessionLaw.Zuchk,
                status: ConcessionTerminationInfoStatus.Draft,
            });
        });
    });

    describe("failure", () => {
        it("refuses a ЗВ concession", async () => {
            // Arrange
            const { concessionId } =
                await createOpenConcessionForTerminationInfo(ConcessionLaw.Zv);

            // Act
            const result = await createConcessionTerminationInfoAction({
                concessionId,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                errors.concessionTerminationInfoNotAvailable,
            );
            expect(
                await concessionTerminationInfoTestingRepository.findByConcessionId(
                    concessionId,
                ),
            ).toBeNull();
        });

        it("refuses a draft concession", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Termination Draft Organization"),
                concedentName: uniqueName("Termination Draft Concedent"),
            });
            const { concessionId } = await createSpecialLawConcession({
                concedentOrganizationId: organizationId,
                law: ConcessionLaw.Zpb,
            });

            // Act
            const result = await createConcessionTerminationInfoAction({
                concessionId,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                errors.concessionTerminationInfoNotAvailable,
            );
        });

        it("refuses an amendment working copy", async () => {
            // Arrange
            const { concessionId } =
                await createOpenConcessionForTerminationInfo(ConcessionLaw.Zpb);
            const { amendmentId } = await createConcessionAmendment({
                concessionId,
            });

            // Act
            const result = await createConcessionTerminationInfoAction({
                concessionId: amendmentId,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                errors.concessionTerminationInfoNotAvailable,
            );
        });

        it("refuses a second record for the same concession", async () => {
            // Arrange
            const { concessionId } =
                await createOpenConcessionForTerminationInfo(
                    ConcessionLaw.Zuchk,
                );
            const terminationInfoId = await createTerminationInfo(concessionId);

            // Act
            const result = await createConcessionTerminationInfoAction({
                concessionId,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                errors.concessionTerminationInfoAlreadyExists,
            );
            const row =
                await concessionTerminationInfoTestingRepository.findByConcessionId(
                    concessionId,
                );
            expect(row?.id).toBe(terminationInfoId);
        });

        it("reports the losing side of a concurrent create as an existing record", async () => {
            // Arrange
            const { concessionId } =
                await createOpenConcessionForTerminationInfo(
                    ConcessionLaw.Zuchk,
                );
            const terminationInfoId = await createTerminationInfo(concessionId);
            vi.spyOn(
                concessionTerminationInfoRepository,
                "findByConcessionId",
            ).mockResolvedValue(null);

            // Act
            const result = await createConcessionTerminationInfoAction({
                concessionId,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                errors.concessionTerminationInfoAlreadyExists,
            );
            const row =
                await concessionTerminationInfoTestingRepository.findByConcessionId(
                    concessionId,
                );
            expect(row?.id).toBe(terminationInfoId);
        });
    });
});
