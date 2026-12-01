import { describe, expect, it } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { addProcedureComplaintDecisionAction } from "../../application/add-procedure-complaint-decision/add-procedure-complaint-decision.action";
import { createProcedureComplaintAction } from "../../application/create-procedure-complaint/create-procedure-complaint.action";
import { fillProcedureComplaintAction } from "../../application/fill-procedure-complaint/fill-procedure-complaint.action";
import { ComplainantType } from "../../domain/complainant-type";
import { ProcedureComplaintDecisionType } from "../../domain/procedure-complaint-decision-type";
import { ProcedureComplaintStatus } from "../../domain/procedure-complaint-status";
import {
    buildAddProcedureComplaintDecisionInput,
    buildFillProcedureComplaintInput,
    createComplaintPdfDocument,
    createDraftProcedureComplaint,
    createProcedureComplaintWithDecision,
    createPublishedProcedureComplaint,
    signInAsOtherConcedentOfficer,
    validComplainantName,
} from "./procedure-complaint-initial-data-factory";
import { procedureComplaintTestingRepository } from "./procedure-complaint-testing-repository";

describe("fillProcedureComplaintAction", { timeout: 60_000 }, () => {
    describe("success", () => {
        it("stores sections I-III and moves the complaint from draft to filled", async () => {
            // Arrange
            const { procedureComplaintId } =
                await createDraftProcedureComplaint({
                    namePrefix: "FillComplaint Success",
                });
            const { documentId } =
                await createComplaintPdfDocument(procedureComplaintId);
            const input = buildFillProcedureComplaintInput(
                procedureComplaintId,
                documentId,
            );

            // Act
            const result = await fillProcedureComplaintAction(input);

            // Assert
            expectSuccessResult(result);
            const persisted =
                await procedureComplaintTestingRepository.findById(
                    procedureComplaintId,
                );
            expect(persisted?.status).toBe(ProcedureComplaintStatus.Filled);
            expect(persisted?.complainantType).toBe(input.complainantType);
            expect(persisted?.complainantName).toBe(validComplainantName);
            expect(persisted?.isParticipant).toBe(true);
            expect(persisted?.complaintRegNumber).toBe(
                input.complaintRegNumber,
            );
            expect(persisted?.reviewBody).toBe(input.reviewBody);
            expect(persisted?.complaintSubject).toEqual(input.complaintSubject);
            expect(persisted?.complaintDocumentId).toBe(documentId);
            expect(
                await procedureComplaintTestingRepository.findAdditionalDocuments(
                    procedureComplaintId,
                ),
            ).toEqual([]);
        });

        it("stores the representative and the accompanying documents for a legal entity", async () => {
            // Arrange
            const { procedureComplaintId } =
                await createDraftProcedureComplaint({
                    namePrefix: "FillComplaint LegalEntity",
                });
            const complaintDocument =
                await createComplaintPdfDocument(procedureComplaintId);
            const [firstAttachment, secondAttachment] = await Promise.all([
                createComplaintPdfDocument(procedureComplaintId),
                createComplaintPdfDocument(procedureComplaintId),
            ]);
            const complainantRepresentative = "Мария Иванова";

            // Act
            const result = await fillProcedureComplaintAction(
                buildFillProcedureComplaintInput(
                    procedureComplaintId,
                    complaintDocument.documentId,
                    {
                        complainantType: ComplainantType.LegalEntity,
                        complainantName: "Строймонтаж ЕООД",
                        complainantRepresentative,
                        additionalDocumentIds: [
                            firstAttachment.documentId,
                            secondAttachment.documentId,
                        ],
                    },
                ),
            );

            // Assert
            expectSuccessResult(result);
            const persisted =
                await procedureComplaintTestingRepository.findById(
                    procedureComplaintId,
                );
            expect(persisted?.complainantRepresentative).toBe(
                complainantRepresentative,
            );
            const attachments =
                await procedureComplaintTestingRepository.findAdditionalDocuments(
                    procedureComplaintId,
                );
            expect(
                attachments.map((attachment) => attachment.documentId).sort(),
            ).toEqual(
                [
                    firstAttachment.documentId,
                    secondAttachment.documentId,
                ].sort(),
            );
            expect(
                attachments.every(
                    (attachment) =>
                        attachment.procedureComplaintId ===
                        procedureComplaintId,
                ),
            ).toBe(true);
        });

        it("keeps, adds and drops accompanying documents when the list is corrected", async () => {
            // Arrange
            const { procedureComplaintId } =
                await createDraftProcedureComplaint({
                    namePrefix: "FillComplaint Diff",
                });
            const { documentId } =
                await createComplaintPdfDocument(procedureComplaintId);
            const [dropped, kept, added] = await Promise.all([
                createComplaintPdfDocument(procedureComplaintId),
                createComplaintPdfDocument(procedureComplaintId),
                createComplaintPdfDocument(procedureComplaintId),
            ]);
            const first = await fillProcedureComplaintAction(
                buildFillProcedureComplaintInput(
                    procedureComplaintId,
                    documentId,
                    {
                        additionalDocumentIds: [
                            dropped.documentId,
                            kept.documentId,
                        ],
                    },
                ),
            );
            expectSuccessResult(first);
            const rowsBefore =
                await procedureComplaintTestingRepository.findAdditionalDocuments(
                    procedureComplaintId,
                );
            const keptRowId = rowsBefore.find(
                (row) => row.documentId === kept.documentId,
            )?.id;

            // Act
            const result = await fillProcedureComplaintAction(
                buildFillProcedureComplaintInput(
                    procedureComplaintId,
                    documentId,
                    {
                        additionalDocumentIds: [
                            kept.documentId,
                            added.documentId,
                        ],
                    },
                ),
            );

            // Assert
            expectSuccessResult(result);
            const rowsAfter =
                await procedureComplaintTestingRepository.findAdditionalDocuments(
                    procedureComplaintId,
                );
            expect(rowsAfter.map((row) => row.documentId).sort()).toEqual(
                [kept.documentId, added.documentId].sort(),
            );
            expect(
                rowsAfter.find((row) => row.documentId === kept.documentId)?.id,
            ).toBe(keptRowId);
        });

        it("clears the representative when a legal entity is corrected to a natural person", async () => {
            // Arrange
            const { procedureComplaintId } =
                await createDraftProcedureComplaint({
                    namePrefix: "FillComplaint ClearRep",
                });
            const { documentId } =
                await createComplaintPdfDocument(procedureComplaintId);
            const first = await fillProcedureComplaintAction(
                buildFillProcedureComplaintInput(
                    procedureComplaintId,
                    documentId,
                    {
                        complainantType: ComplainantType.LegalEntity,
                        complainantName: "Строймонтаж ЕООД",
                        complainantRepresentative: "Мария Иванова",
                    },
                ),
            );
            expectSuccessResult(first);

            // Act
            const result = await fillProcedureComplaintAction(
                buildFillProcedureComplaintInput(
                    procedureComplaintId,
                    documentId,
                    {
                        complainantType: ComplainantType.NaturalPerson,
                        complainantRepresentative: "Мария Иванова",
                    },
                ),
            );

            // Assert
            expectSuccessResult(result);
            const persisted =
                await procedureComplaintTestingRepository.findById(
                    procedureComplaintId,
                );
            expect(persisted?.complainantRepresentative).toBeNull();
        });

        it("keeps a filled complaint filled when its data is corrected", async () => {
            // Arrange
            const { procedureComplaintId } =
                await createDraftProcedureComplaint({
                    namePrefix: "FillComplaint Correct",
                });
            const { documentId } =
                await createComplaintPdfDocument(procedureComplaintId);
            const first = await fillProcedureComplaintAction(
                buildFillProcedureComplaintInput(
                    procedureComplaintId,
                    documentId,
                ),
            );
            expectSuccessResult(first);
            const complaintRegNumber = "ВХ-коригиран-2026";

            // Act
            const result = await fillProcedureComplaintAction(
                buildFillProcedureComplaintInput(
                    procedureComplaintId,
                    documentId,
                    { complaintRegNumber },
                ),
            );

            // Assert
            expectSuccessResult(result);
            const persisted =
                await procedureComplaintTestingRepository.findById(
                    procedureComplaintId,
                );
            expect(persisted?.status).toBe(ProcedureComplaintStatus.Filled);
            expect(persisted?.complaintRegNumber).toBe(complaintRegNumber);
        });

        it("corrects a published complaint and keeps it published", async () => {
            // Arrange
            const { procedureComplaintId, complaintDocumentId } =
                await createPublishedProcedureComplaint({
                    namePrefix: "FillComplaint Published",
                });
            const complaintRegNumber = "ВХ-публикувана-2026";

            // Act
            const result = await fillProcedureComplaintAction(
                buildFillProcedureComplaintInput(
                    procedureComplaintId,
                    complaintDocumentId,
                    { complaintRegNumber },
                ),
            );

            // Assert
            expectSuccessResult(result);
            const persisted =
                await procedureComplaintTestingRepository.findById(
                    procedureComplaintId,
                );
            expect(persisted?.status).toBe(ProcedureComplaintStatus.Published);
            expect(persisted?.complaintRegNumber).toBe(complaintRegNumber);
        });
    });

    describe("failure", () => {
        it("persists nothing when one field of the three sections is invalid", async () => {
            // Arrange
            const { procedureComplaintId } =
                await createDraftProcedureComplaint({
                    namePrefix: "FillComplaint AllOrNothing",
                });
            const { documentId } =
                await createComplaintPdfDocument(procedureComplaintId);
            const attachment =
                await createComplaintPdfDocument(procedureComplaintId);

            // Act
            const result = await fillProcedureComplaintAction(
                buildFillProcedureComplaintInput(
                    procedureComplaintId,
                    documentId,
                    {
                        complainantName: "Ив",
                        additionalDocumentIds: [attachment.documentId],
                    },
                ),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["complainantName"]],
            });
            const persisted =
                await procedureComplaintTestingRepository.findById(
                    procedureComplaintId,
                );
            expect(persisted?.status).toBe(ProcedureComplaintStatus.Draft);
            expect(persisted?.complainantName).toBeNull();
            expect(persisted?.complaintDocumentId).toBeNull();
            expect(
                await procedureComplaintTestingRepository.findAdditionalDocuments(
                    procedureComplaintId,
                ),
            ).toEqual([]);
        });

        it("rejects an accompanying document uploaded for another complaint and persists nothing", async () => {
            // Arrange
            const { procedureId, procedureComplaintId } =
                await createDraftProcedureComplaint({
                    namePrefix: "FillComplaint ForeignDoc",
                });
            const other = await createProcedureComplaintAction({ procedureId });
            expectSuccessResult(other);
            const { documentId } =
                await createComplaintPdfDocument(procedureComplaintId);
            const foreignAttachment = await createComplaintPdfDocument(
                other.value.procedureComplaintId,
            );

            // Act
            const result = await fillProcedureComplaintAction(
                buildFillProcedureComplaintInput(
                    procedureComplaintId,
                    documentId,
                    { additionalDocumentIds: [foreignAttachment.documentId] },
                ),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            const persisted =
                await procedureComplaintTestingRepository.findById(
                    procedureComplaintId,
                );
            expect(persisted?.status).toBe(ProcedureComplaintStatus.Draft);
            expect(
                await procedureComplaintTestingRepository.findAdditionalDocuments(
                    procedureComplaintId,
                ),
            ).toEqual([]);
        });

        it("rejects a missing complaint document", async () => {
            // Arrange
            const { procedureComplaintId } =
                await createDraftProcedureComplaint({
                    namePrefix: "FillComplaint NoPdf",
                });
            const { documentId } =
                await createComplaintPdfDocument(procedureComplaintId);

            // Act
            const result = await fillProcedureComplaintAction(
                buildFillProcedureComplaintInput(
                    procedureComplaintId,
                    documentId,
                    { complaintDocumentId: null },
                ),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["complaintDocumentId"]],
            });
        });

        it("rejects a decision document as the complaint PDF and a ruling as an accompanying document", async () => {
            // Arrange
            const {
                procedureComplaintId,
                complaintDocumentId,
                decisionDocumentId,
            } = await createProcedureComplaintWithDecision({
                namePrefix: "FillComplaint OnDecision",
            });
            const rulingDocument =
                await createComplaintPdfDocument(procedureComplaintId);
            expectSuccessResult(
                await addProcedureComplaintDecisionAction(
                    buildAddProcedureComplaintDecisionInput(
                        procedureComplaintId,
                        rulingDocument.documentId,
                        { type: ProcedureComplaintDecisionType.Ruling },
                    ),
                ),
            );

            // Act
            const result = await fillProcedureComplaintAction(
                buildFillProcedureComplaintInput(
                    procedureComplaintId,
                    decisionDocumentId,
                    { additionalDocumentIds: [rulingDocument.documentId] },
                ),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [
                    ["complaintDocumentId"],
                    ["additionalDocumentIds", 0],
                ],
            });
            const persisted =
                await procedureComplaintTestingRepository.findById(
                    procedureComplaintId,
                );
            expect(persisted?.complaintDocumentId).toBe(complaintDocumentId);
            expect(
                await procedureComplaintTestingRepository.findAdditionalDocuments(
                    procedureComplaintId,
                ),
            ).toEqual([]);
        });

        it("returns a validation result for an unknown complaint id shape", async () => {
            // Arrange
            await createDraftProcedureComplaint({
                namePrefix: "FillComplaint BadId",
            });

            // Act
            const result = await fillProcedureComplaintAction(
                buildFillProcedureComplaintInput("not-a-uuid", createUuid()),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedureComplaintId"]],
            });
        });

        it("forbids an officer of another organization and leaves the complaint empty", async () => {
            // Arrange
            const { procedureComplaintId } =
                await createDraftProcedureComplaint({
                    namePrefix: "FillComplaint CrossOrg",
                });
            const { documentId } =
                await createComplaintPdfDocument(procedureComplaintId);
            await signInAsOtherConcedentOfficer();

            // Act & Assert
            await expect(
                fillProcedureComplaintAction(
                    buildFillProcedureComplaintInput(
                        procedureComplaintId,
                        documentId,
                    ),
                ),
            ).rejects.toThrow();
            const persisted =
                await procedureComplaintTestingRepository.findById(
                    procedureComplaintId,
                );
            expect(persisted?.status).toBe(ProcedureComplaintStatus.Draft);
            expect(persisted?.complainantName).toBeNull();
        });
    });
});
