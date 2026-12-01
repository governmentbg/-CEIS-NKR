import { describe, expect, it } from "vitest";

import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureReadOnlyRepository } from "../../infrastructure/procedure-read-only-repository";
import {
    createConcedentOfficer,
    createProcedureForOfficer,
} from "./procedure-initial-data-factory";
import { procedureTestingRepository } from "./procedure-testing-repository";

const estimatedValueBgn = 1_000_000;

async function createOwnedProcedure(label: string): Promise<string> {
    await createConcedentOfficer({
        organizationName: uniqueName(`${label} Municipality`),
        concedentName: uniqueName(`${label} Concedent`),
    });
    const { procedureId } = await createProcedureForOfficer({
        concessionName: uniqueName(`${label} Concession`),
    });

    return procedureId;
}

describe("procedureReadOnlyRepository.findBasicDataById", () => {
    describe("success", () => {
        it("returns the BGN original of the estimated value of a migrated completed procedure", async () => {
            // Arrange
            const procedureId = await createOwnedProcedure("Bgn Basic Data");
            await procedureTestingRepository.stampEstimatedValueBgn(
                procedureId,
                {
                    isMigrated: true,
                    status: ProcedureStatus.Completed,
                    estimatedValueBgn,
                },
            );

            // Act
            const basicData =
                await procedureReadOnlyRepository.findBasicDataById(
                    procedureId,
                );

            // Assert
            expect(basicData?.estimatedValueBgn).toBe(estimatedValueBgn);
        });

        it("returns no BGN original for a procedure the migration did not bring over with one", async () => {
            // Arrange
            const procedureId = await createOwnedProcedure("Bgn None");

            // Act
            const basicData =
                await procedureReadOnlyRepository.findBasicDataById(
                    procedureId,
                );

            // Assert
            expect(basicData?.estimatedValueBgn).toBeNull();
        });
    });
});

describe("procedure_estimated_value_bgn_check", () => {
    describe("success", () => {
        it("accepts a BGN original on a migrated terminated procedure", async () => {
            // Arrange
            const procedureId = await createOwnedProcedure("Bgn Terminated");

            // Act
            await procedureTestingRepository.stampEstimatedValueBgn(
                procedureId,
                {
                    isMigrated: true,
                    status: ProcedureStatus.Terminated,
                    estimatedValueBgn,
                },
            );

            // Assert
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.estimatedValueBgn?.toNumber()).toBe(
                estimatedValueBgn,
            );
        });
    });

    describe("failure", () => {
        it("refuses a BGN original on a procedure that was not migrated", async () => {
            // Arrange
            const procedureId = await createOwnedProcedure("Bgn Not Migrated");

            // Act & Assert
            await expect(
                procedureTestingRepository.stampEstimatedValueBgn(procedureId, {
                    isMigrated: false,
                    status: ProcedureStatus.Completed,
                    estimatedValueBgn,
                }),
            ).rejects.toThrow();
        });

        it("refuses a BGN original on a migrated procedure that has not ended", async () => {
            // Arrange
            const procedureId = await createOwnedProcedure("Bgn Open");

            // Act & Assert
            await expect(
                procedureTestingRepository.stampEstimatedValueBgn(procedureId, {
                    isMigrated: true,
                    status: ProcedureStatus.Open,
                    estimatedValueBgn,
                }),
            ).rejects.toThrow();
        });

        it("refuses a BGN original on an amendment", async () => {
            // Arrange
            const originalProcedureId = await createOwnedProcedure(
                "Bgn Amendment Original",
            );
            const { procedureId: amendmentId } =
                await createProcedureForOfficer({
                    concessionName: uniqueName("Bgn Amendment Concession"),
                });

            // Act & Assert
            await expect(
                procedureTestingRepository.stampEstimatedValueBgn(amendmentId, {
                    isMigrated: true,
                    status: ProcedureStatus.Completed,
                    estimatedValueBgn,
                    amendmentOfProcedureId: originalProcedureId,
                }),
            ).rejects.toThrow();
        });
    });
});
