import { describe, expect, it } from "vitest";

import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { ProcedureBatchStatus } from "../../domain/procedure-batch-status";
import { ProcedureStatus } from "../../domain/procedure-status";
import {
    createConcedentOfficer,
    createProcedureForOfficer,
} from "./procedure-initial-data-factory";
import { procedureTestingRepository } from "./procedure-testing-repository";

async function createProcedureInOpenBatch(
    label: string,
): Promise<{ readonly procedureId: string; readonly batchId: string }> {
    await createConcedentOfficer({
        organizationName: uniqueName(`${label} Municipality`),
        concedentName: uniqueName(`${label} Concedent`),
    });
    const { procedureId } = await createProcedureForOfficer({
        concessionName: uniqueName(`${label} Concession`),
    });
    const { batchId } = await procedureTestingRepository.markOpenForSubmission(
        procedureId,
        uniqueName("121"),
    );

    return { procedureId, batchId };
}

describe("procedure_finished_at_check", () => {
    describe("success", () => {
        it.each([ProcedureStatus.Completed, ProcedureStatus.Terminated])(
            "accepts a migrated %s procedure without the date it ended",
            async (status) => {
                // Arrange
                const { procedureId } =
                    await createProcedureInOpenBatch("Finished Migrated");

                // Act
                await procedureTestingRepository.stampEndedWithoutFinishedAt(
                    procedureId,
                    { isMigrated: true, status },
                );

                // Assert
                const procedure =
                    await procedureTestingRepository.findById(procedureId);
                expect(procedure).toMatchObject({ status, finishedAt: null });
            },
        );
    });

    describe("failure", () => {
        it.each([ProcedureStatus.Completed, ProcedureStatus.Terminated])(
            "refuses a %s procedure created in the registry without the date it ended",
            async (status) => {
                // Arrange
                const { procedureId } = await createProcedureInOpenBatch(
                    "Finished Not Migrated",
                );

                // Act & Assert
                await expect(
                    procedureTestingRepository.stampEndedWithoutFinishedAt(
                        procedureId,
                        { isMigrated: false, status },
                    ),
                ).rejects.toThrow();
            },
        );
    });
});

describe("procedure_suspended_at_check", () => {
    describe("success", () => {
        it("accepts a migrated suspended procedure without the date it was suspended", async () => {
            // Arrange
            const { procedureId } =
                await createProcedureInOpenBatch("Suspended Migrated");

            // Act
            await procedureTestingRepository.stampSuspendedWithoutSuspendedAt(
                procedureId,
                { isMigrated: true },
            );

            // Assert
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure).toMatchObject({
                status: ProcedureStatus.Suspended,
                suspendedAt: null,
            });
        });
    });

    describe("failure", () => {
        it("refuses a suspended procedure created in the registry without the date it was suspended", async () => {
            // Arrange
            const { procedureId } = await createProcedureInOpenBatch(
                "Suspended Not Migrated",
            );

            // Act & Assert
            await expect(
                procedureTestingRepository.stampSuspendedWithoutSuspendedAt(
                    procedureId,
                    { isMigrated: false },
                ),
            ).rejects.toThrow();
        });
    });
});

describe("procedure_batch_closed_on_check and procedure_batch_closing_document_check", () => {
    describe("success", () => {
        it("accepts a migrated file closed without a closing date or document", async () => {
            // Arrange
            const { batchId } =
                await createProcedureInOpenBatch("Batch Migrated");

            // Act
            await procedureTestingRepository.stampBatchClosedWithoutClosing(
                batchId,
                { isMigrated: true },
            );

            // Assert
            const batch =
                await procedureTestingRepository.findBatchById(batchId);
            expect(batch).toMatchObject({
                status: ProcedureBatchStatus.Closed,
                closedOn: null,
                closingDocumentId: null,
            });
        });
    });

    describe("failure", () => {
        it("refuses a file created in the registry closed without a closing date or document", async () => {
            // Arrange
            const { batchId } =
                await createProcedureInOpenBatch("Batch Not Migrated");

            // Act & Assert
            await expect(
                procedureTestingRepository.stampBatchClosedWithoutClosing(
                    batchId,
                    { isMigrated: false },
                ),
            ).rejects.toThrow();
        });
    });
});
