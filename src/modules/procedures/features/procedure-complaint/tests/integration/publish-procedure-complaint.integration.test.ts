import { describe, expect, it } from "vitest";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { procedureTestingRepository } from "../../../procedure/tests/integration/procedure-testing-repository";
import { publishProcedureComplaintAction } from "../../application/publish-procedure-complaint/publish-procedure-complaint.action";
import { ProcedureComplaintStatus } from "../../domain/procedure-complaint-status";
import {
    buildFillProcedureComplaintInput,
    createComplaintPdfDocument,
    createFilledProcedureComplaint,
    createPublishedProcedureComplaint,
    signInAsOtherConcedentOfficer,
} from "./procedure-complaint-initial-data-factory";
import { procedureComplaintTestingRepository } from "./procedure-complaint-testing-repository";

describe("publishProcedureComplaintAction", { timeout: 120_000 }, () => {
    describe("success", () => {
        it("publishes a filled complaint and leaves the open procedure untouched", async () => {
            // Arrange
            const { procedureId, procedureComplaintId, complaintDocumentId } =
                await createFilledProcedureComplaint({
                    namePrefix: "PublishComplaint Open",
                });

            // Act
            const result = await publishProcedureComplaintAction(
                buildFillProcedureComplaintInput(
                    procedureComplaintId,
                    complaintDocumentId,
                ),
            );

            // Assert
            expectSuccessResult(result);
            const complaint =
                await procedureComplaintTestingRepository.findById(
                    procedureComplaintId,
                );
            expect(complaint?.status).toBe(ProcedureComplaintStatus.Published);
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Open);
            expect(procedure?.suspendedAt).toBeNull();
        });

        it("publishes a complaint against a completed procedure without touching it", async () => {
            // Arrange
            const { procedureId, procedureComplaintId, complaintDocumentId } =
                await createFilledProcedureComplaint({
                    namePrefix: "PublishComplaint Completed",
                });
            await procedureTestingRepository.setStatusAndSubmissionDeadline(
                procedureId,
                ProcedureStatus.Completed,
                null,
            );

            // Act
            const result = await publishProcedureComplaintAction(
                buildFillProcedureComplaintInput(
                    procedureComplaintId,
                    complaintDocumentId,
                ),
            );

            // Assert
            expectSuccessResult(result);
            const complaint =
                await procedureComplaintTestingRepository.findById(
                    procedureComplaintId,
                );
            expect(complaint?.status).toBe(ProcedureComplaintStatus.Published);
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Completed);
        });

        it("saves the submitted form together with the publication", async () => {
            // Arrange
            const { procedureComplaintId, complaintDocumentId } =
                await createFilledProcedureComplaint({
                    namePrefix: "PublishComplaint SavesForm",
                });
            const attachment =
                await createComplaintPdfDocument(procedureComplaintId);
            const complaintRegNumber = "ВХ-публикация-2026";

            // Act
            const result = await publishProcedureComplaintAction(
                buildFillProcedureComplaintInput(
                    procedureComplaintId,
                    complaintDocumentId,
                    {
                        complaintRegNumber,
                        additionalDocumentIds: [attachment.documentId],
                    },
                ),
            );

            // Assert
            expectSuccessResult(result);
            const complaint =
                await procedureComplaintTestingRepository.findById(
                    procedureComplaintId,
                );
            expect(complaint?.complaintRegNumber).toBe(complaintRegNumber);
            expect(
                (
                    await procedureComplaintTestingRepository.findAdditionalDocuments(
                        procedureComplaintId,
                    )
                ).map((row) => row.documentId),
            ).toEqual([attachment.documentId]);
        });
    });

    describe("failure", () => {
        it("persists nothing when a field of the submitted form is invalid", async () => {
            // Arrange
            const { procedureComplaintId, complaintDocumentId } =
                await createFilledProcedureComplaint({
                    namePrefix: "PublishComplaint Invalid",
                });

            // Act
            const result = await publishProcedureComplaintAction(
                buildFillProcedureComplaintInput(
                    procedureComplaintId,
                    complaintDocumentId,
                    { complainantName: "Ив" },
                ),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["complainantName"]],
            });
            const complaint =
                await procedureComplaintTestingRepository.findById(
                    procedureComplaintId,
                );
            expect(complaint?.status).toBe(ProcedureComplaintStatus.Filled);
        });

        it("rejects publishing the same complaint twice", async () => {
            // Arrange
            const { procedureComplaintId, complaintDocumentId } =
                await createPublishedProcedureComplaint({
                    namePrefix: "PublishComplaint Twice",
                });

            // Act
            const result = await publishProcedureComplaintAction(
                buildFillProcedureComplaintInput(
                    procedureComplaintId,
                    complaintDocumentId,
                ),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.complaintPublishRequiresFilled,
            );
        });

        // Both requests were authorized on the same FILLED copy. The complaint-row
        // lock makes the second one re-read the complaint the first one published,
        // so publish() rejects it.
        it("rejects the second of two simultaneous publishes of the same complaint", async () => {
            // Arrange
            const { procedureId, procedureComplaintId, complaintDocumentId } =
                await createFilledProcedureComplaint({
                    namePrefix: "PublishComplaint Race",
                });
            const input = buildFillProcedureComplaintInput(
                procedureComplaintId,
                complaintDocumentId,
            );

            // Act
            const [first, second] = await Promise.all([
                publishProcedureComplaintAction(input),
                publishProcedureComplaintAction(input),
            ]);

            // Assert
            const succeeded = first.isSuccess ? first : second;
            const failed = first.isSuccess ? second : first;
            expectSuccessResult(succeeded);
            expectFailureResult(failed, { kind: failureKind.state });
            expect(failed.error.messageKeyword).toBe(
                keywords.procedures.errors.complaintPublishRequiresFilled,
            );
            const complaint =
                await procedureComplaintTestingRepository.findById(
                    procedureComplaintId,
                );
            expect(complaint?.status).toBe(ProcedureComplaintStatus.Published);
            const procedure =
                await procedureTestingRepository.findById(procedureId);
            expect(procedure?.status).toBe(ProcedureStatus.Open);
        });

        it("forbids an officer of another organization and leaves the complaint filled", async () => {
            // Arrange
            const { procedureComplaintId, complaintDocumentId } =
                await createFilledProcedureComplaint({
                    namePrefix: "PublishComplaint CrossOrg",
                });
            await signInAsOtherConcedentOfficer();

            // Act & Assert
            await expect(
                publishProcedureComplaintAction(
                    buildFillProcedureComplaintInput(
                        procedureComplaintId,
                        complaintDocumentId,
                    ),
                ),
            ).rejects.toThrow();
            const complaint =
                await procedureComplaintTestingRepository.findById(
                    procedureComplaintId,
                );
            expect(complaint?.status).toBe(ProcedureComplaintStatus.Filled);
        });
    });
});
