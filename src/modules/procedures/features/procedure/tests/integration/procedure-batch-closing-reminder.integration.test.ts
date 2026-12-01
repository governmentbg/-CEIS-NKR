import { describe, expect, it } from "vitest";

import { expectSuccessResult } from "@/tests/default-assertions";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { createComplaintPdfDocument } from "../../../procedure-complaint/tests/integration/procedure-complaint-initial-data-factory";
import { deleteProcedureAction } from "../../application/delete-procedure/delete-procedure.action";
import { findProcedureBatchesDueForClosingReminder } from "../../application/find-procedure-batches-due-for-closing-reminder/find-procedure-batches-due-for-closing-reminder";
import { recordProcedureBatchClosingRemindersSent } from "../../application/record-procedure-batch-closing-reminders-sent/record-procedure-batch-closing-reminders-sent";
import { ProcedureStatus } from "../../domain/procedure-status";
import {
    createConcedentOfficer,
    createEndedProcedureInBatchForOfficer,
    createProcedureForOfficer,
} from "./procedure-initial-data-factory";
import { procedureTestingRepository } from "./procedure-testing-repository";

const DAY_MS = 24 * 60 * 60 * 1000;

function createOfficer(label: string) {
    return createConcedentOfficer({
        organizationName: uniqueName(`Reminder ${label} Muni`),
        concedentName: uniqueName(`Reminder ${label} Concedent`),
    });
}

async function createEndedBatch(label: string) {
    const officer = await createOfficer(label);
    const concessionName = uniqueName(`Reminder ${label} Concession`);
    const ended = await createEndedProcedureInBatchForOfficer({
        concessionName,
        endedStatus: ProcedureStatus.Terminated,
    });

    return {
        ...ended,
        concessionName,
        organizationId: officer.organizationId,
    };
}

async function findDueBatchIds(now: Date): Promise<readonly string[]> {
    const rows = await findProcedureBatchesDueForClosingReminder(now);
    return rows.map((row) => row.id);
}

describe("findProcedureBatchesDueForClosingReminder", {
    timeout: 180_000,
}, () => {
    describe("success", () => {
        it("lists an open file whose procedures have all ended and that was never reminded", async () => {
            // Arrange
            const { batchId, procedureId, concessionName, organizationId } =
                await createEndedBatch("Never");
            const batch =
                await procedureTestingRepository.findBatchById(batchId);

            // Act
            const rows = await findProcedureBatchesDueForClosingReminder(
                new Date(),
            );

            // Assert
            expect(rows).toContainEqual({
                id: batchId,
                publicationNumber: batch?.publicationNumber,
                concedentOrganizationId: organizationId,
                latestProcedureId: procedureId,
                concessionName,
            });
        });

        it("lists a file whose only other procedure is a deleted draft, linking its ended procedure", async () => {
            // Arrange
            const { batchId, procedureId } =
                await createEndedBatch("DeletedDraft");
            const { procedureId: draftProcedureId } =
                await createProcedureForOfficer({
                    concessionName: uniqueName(
                        "Reminder DeletedDraft Repeat Concession",
                    ),
                });
            await procedureTestingRepository.linkToBatch(
                draftProcedureId,
                batchId,
            );
            expectSuccessResult(
                await deleteProcedureAction({ procedureId: draftProcedureId }),
            );

            // Act
            const rows = await findProcedureBatchesDueForClosingReminder(
                new Date(),
            );

            // Assert
            const row = rows.find((candidate) => candidate.id === batchId);
            expect(row?.latestProcedureId).toBe(procedureId);
        });

        it("lists a file last reminded four weeks before", async () => {
            // Arrange
            const now = new Date();
            const { batchId } = await createEndedBatch("FourWeeks");
            await procedureTestingRepository.setBatchClosingReminderSentAt(
                batchId,
                new Date(now.getTime() - 28 * DAY_MS),
            );

            // Act
            const dueBatchIds = await findDueBatchIds(now);

            // Assert
            expect(dueBatchIds).toContain(batchId);
        });

        it("leaves out a file reminded within the last four weeks", async () => {
            // Arrange
            const now = new Date();
            const { batchId } = await createEndedBatch("ThreeWeeks");
            await procedureTestingRepository.setBatchClosingReminderSentAt(
                batchId,
                new Date(now.getTime() - 21 * DAY_MS),
            );

            // Act
            const dueBatchIds = await findDueBatchIds(now);

            // Assert
            expect(dueBatchIds).not.toContain(batchId);
        });

        it("leaves out a file with a procedure still running", async () => {
            // Arrange
            await createOfficer("Running");
            const { procedureId } = await createProcedureForOfficer({
                concessionName: uniqueName("Reminder Running Concession"),
            });
            const { batchId } =
                await procedureTestingRepository.markOpenForSubmission(
                    procedureId,
                );

            // Act
            const dueBatchIds = await findDueBatchIds(new Date());

            // Assert
            expect(dueBatchIds).not.toContain(batchId);
        });

        it("leaves out a closed file", async () => {
            // Arrange
            const { batchId } = await createEndedBatch("Closed");
            const { documentId } = await createComplaintPdfDocument(batchId);
            await procedureTestingRepository.markBatchClosed(
                batchId,
                documentId,
            );

            // Act
            const dueBatchIds = await findDueBatchIds(new Date());

            // Assert
            expect(dueBatchIds).not.toContain(batchId);
        });
    });
});

describe("recordProcedureBatchClosingRemindersSent", {
    timeout: 180_000,
}, () => {
    describe("success", () => {
        it("stamps every due file and returns its id", async () => {
            // Arrange
            const sentAt = new Date();
            await createOfficer("Record");
            const first = await createEndedProcedureInBatchForOfficer({
                concessionName: uniqueName("Reminder Record First"),
                endedStatus: ProcedureStatus.Completed,
            });
            const second = await createEndedProcedureInBatchForOfficer({
                concessionName: uniqueName("Reminder Record Second"),
                endedStatus: ProcedureStatus.Terminated,
            });
            const batchIds = [first.batchId, second.batchId];

            // Act
            const recordedBatchIds =
                await recordProcedureBatchClosingRemindersSent(
                    batchIds,
                    sentAt,
                );

            // Assert
            expect(recordedBatchIds).toEqual(batchIds);
            const [firstBatch, secondBatch] = await Promise.all(
                batchIds.map((batchId) =>
                    procedureTestingRepository.findBatchById(batchId),
                ),
            );
            expect(firstBatch?.closingReminderSentAt).toEqual(sentAt);
            expect(secondBatch?.closingReminderSentAt).toEqual(sentAt);
        });

        it("skips a file reminded since it was found due", async () => {
            // Arrange
            const sentAt = new Date();
            const previousReminderSentAt = new Date(sentAt.getTime() - DAY_MS);
            const { batchId } = await createEndedBatch("AlreadyReminded");
            await procedureTestingRepository.setBatchClosingReminderSentAt(
                batchId,
                previousReminderSentAt,
            );

            // Act
            const recordedBatchIds =
                await recordProcedureBatchClosingRemindersSent(
                    [batchId],
                    sentAt,
                );

            // Assert
            expect(recordedBatchIds).toEqual([]);
            const batch =
                await procedureTestingRepository.findBatchById(batchId);
            expect(batch?.closingReminderSentAt).toEqual(
                previousReminderSentAt,
            );
        });
    });
});
