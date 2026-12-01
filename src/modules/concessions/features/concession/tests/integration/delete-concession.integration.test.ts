import { describe, expect, it } from "vitest";

import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    createConcessionOfficer,
    createOfficerWithSpecialLawConcession,
    createProcedureBornConcession,
    forceOpenConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { createConcessionAction } from "../../application/create-concession/create-concession.action";
import { createConcessionAmendmentAction } from "../../application/create-concession-amendment/create-concession-amendment.action";
import { deleteConcession } from "../../application/delete-concession/delete-concession";
import { deleteConcessionAction } from "../../application/delete-concession/delete-concession.action";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionRepository } from "../../infrastructure/concession-repository";

const deletedAt = new Date("2026-08-15T10:00:00.000Z");

async function loadConcession(concessionId: string) {
    const concession = await concessionRepository.findById(concessionId);
    if (!concession) {
        throw new Error(`Expected concession ${concessionId} to exist.`);
    }

    return concession;
}

describe("deleteConcession", () => {
    describe("success", () => {
        it("soft-deletes a special-law draft and dates it", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();

            // Act
            const concessionEntity = await loadConcession(concessionId);
            const result = await deleteConcession(concessionEntity, deletedAt);

            // Assert
            expectSuccessResult(result);
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Deleted);
            expect(concession?.deletedAt).toEqual(deletedAt);
        });

        it("soft-deletes a draft under Приложение № 4 that has no subject yet", async () => {
            // Arrange
            await createConcessionOfficer({
                organizationName: uniqueName("Delete Annex4 Municipality"),
                concedentName: uniqueName("Delete Annex4 Concedent"),
            });
            const createResult = await createConcessionAction({
                kind: "zkAnnex4Exception",
                isAboveEuropeanThreshold: false,
                concessionName: uniqueName("Концесия по Приложение № 4"),
            });
            expectSuccessResult(createResult);
            const { concessionId } = createResult.value;

            // Act
            const concessionEntity = await loadConcession(concessionId);
            const result = await deleteConcession(concessionEntity, deletedAt);

            // Assert
            expectSuccessResult(result);
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.concessionSubjectType).toBeNull();
            expect(concession?.status).toBe(ConcessionStatus.Deleted);
            expect(concession?.deletedAt).toEqual(deletedAt);
        });
    });

    describe("failure", () => {
        it("refuses a concession created from a procedure, leaving it undeleted", async () => {
            // Arrange
            const { organizationId } = await createConcessionOfficer({
                organizationName: uniqueName("Delete ZK Municipality"),
                concedentName: uniqueName("Delete ZK Concedent"),
            });
            const { concessionId } = await createProcedureBornConcession({
                concedentOrganizationId: organizationId,
                isAboveEuropeanThreshold: false,
            });

            // Act
            const concessionEntity = await loadConcession(concessionId);
            const result = await deleteConcession(concessionEntity, deletedAt);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Draft);
            expect(concession?.deletedAt).toBeNull();
        });

        it("refuses an amendment, leaving it undeleted", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            await forceOpenConcession({ concessionId });
            const amendmentResult = await createConcessionAmendmentAction({
                concessionId,
            });
            expectSuccessResult(amendmentResult);
            const { amendmentId } = amendmentResult.value;

            // Act
            const amendmentEntity = await loadConcession(amendmentId);
            const result = await deleteConcession(amendmentEntity, deletedAt);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const amendment = await concessionRepository.findById(amendmentId);
            expect(amendment?.status).toBe(ConcessionStatus.Draft);
            expect(amendment?.deletedAt).toBeNull();
        });

        it("refuses a concession that is not a draft", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            await forceOpenConcession({ concessionId });

            // Act
            const concessionEntity = await loadConcession(concessionId);
            const result = await deleteConcession(concessionEntity, deletedAt);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Open);
            expect(concession?.deletedAt).toBeNull();
        });
    });
});

describe("deleteConcessionAction", () => {
    describe("success", () => {
        it("deletes the concession and records who did it", async () => {
            // Arrange
            const { concessionId, employeeUserId } =
                await createOfficerWithSpecialLawConcession();

            // Act
            const result = await deleteConcessionAction({ concessionId });

            // Assert
            expectSuccessResult(result);
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Deleted);
            expect(concession?.deletedAt).not.toBeNull();
            const logEntry =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.deleteConcession,
                        contextKey: "concessionId",
                        contextValue: concessionId,
                    },
                );
            expect(logEntry?.moduleType).toBe(
                applicationLogModuleType.concession,
            );
            expect(logEntry?.createdByUserId).toBe(employeeUserId);
            expect(logEntry?.context).toEqual({ concessionId });
        });
    });

    describe("failure", () => {
        it("forbids an officer of another concedent", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();
            await createConcessionOfficer({
                organizationName: uniqueName("Foreign Delete Municipality"),
                concedentName: uniqueName("Foreign Delete Concedent"),
            });

            // Act & Assert
            await expect(
                deleteConcessionAction({ concessionId }),
            ).rejects.toThrow();
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Draft);
        });
    });
});
