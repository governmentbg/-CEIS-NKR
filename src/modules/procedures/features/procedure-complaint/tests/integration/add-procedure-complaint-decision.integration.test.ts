import { describe, expect, it } from "vitest";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { procedureTestingRepository } from "../../../procedure/tests/integration/procedure-testing-repository";
import { addProcedureComplaintDecisionAction } from "../../application/add-procedure-complaint-decision/add-procedure-complaint-decision.action";
import { createProcedureComplaintAction } from "../../application/create-procedure-complaint/create-procedure-complaint.action";
import { ComplaintReviewBody } from "../../domain/complaint-review-body";
import { ProcedureComplaintDecisionType } from "../../domain/procedure-complaint-decision-type";
import {
    buildAddProcedureComplaintDecisionInput,
    createComplaintPdfDocument,
    createFilledProcedureComplaint,
    createPublishedProcedureComplaint,
    signInAsOtherConcedentOfficer,
    validComplaintDecisionNumber,
} from "./procedure-complaint-initial-data-factory";
import { procedureComplaintTestingRepository } from "./procedure-complaint-testing-repository";

describe("addProcedureComplaintDecisionAction", { timeout: 120_000 }, () => {
    describe("success", () => {
        it.each(Object.values(ProcedureComplaintDecisionType))(
            "adds a %s to a published complaint and leaves the procedure untouched",
            async (type) => {
                // Arrange
                const { procedureId, procedureComplaintId } =
                    await createPublishedProcedureComplaint({
                        namePrefix: `AddDecision ${type}`,
                    });
                const decisionDocument =
                    await createComplaintPdfDocument(procedureComplaintId);
                const input = buildAddProcedureComplaintDecisionInput(
                    procedureComplaintId,
                    decisionDocument.documentId,
                    { type, reviewBody: ComplaintReviewBody.Sac },
                );

                // Act
                const result = await addProcedureComplaintDecisionAction(input);

                // Assert
                expectSuccessResult(result);
                const [decision] =
                    await procedureComplaintTestingRepository.findDecisions(
                        procedureComplaintId,
                    );
                expect(decision?.id).toBe(result.value.decisionId);
                expect(decision?.type).toBe(type);
                expect(decision?.reviewBody).toBe(ComplaintReviewBody.Sac);
                expect(decision?.decisionNumber).toBe(
                    validComplaintDecisionNumber,
                );
                expect(decision?.documentId).toBe(decisionDocument.documentId);
                const procedure =
                    await procedureTestingRepository.findById(procedureId);
                expect(procedure?.status).toBe(ProcedureStatus.Open);
            },
        );

        it("adds a ruling after a decision, oldest first", async () => {
            // Arrange
            const { procedureComplaintId } =
                await createPublishedProcedureComplaint({
                    namePrefix: "AddDecision Second",
                });
            const [cpcDocument, sacDocument] = await Promise.all([
                createComplaintPdfDocument(procedureComplaintId),
                createComplaintPdfDocument(procedureComplaintId),
            ]);
            expectSuccessResult(
                await addProcedureComplaintDecisionAction(
                    buildAddProcedureComplaintDecisionInput(
                        procedureComplaintId,
                        cpcDocument.documentId,
                    ),
                ),
            );

            // Act
            const result = await addProcedureComplaintDecisionAction(
                buildAddProcedureComplaintDecisionInput(
                    procedureComplaintId,
                    sacDocument.documentId,
                    {
                        type: ProcedureComplaintDecisionType.Ruling,
                        reviewBody: ComplaintReviewBody.Sac,
                    },
                ),
            );

            // Assert
            expectSuccessResult(result);
            const decisions =
                await procedureComplaintTestingRepository.findDecisions(
                    procedureComplaintId,
                );
            expect(decisions.map((decision) => decision.documentId)).toEqual([
                cpcDocument.documentId,
                sacDocument.documentId,
            ]);
        });

        it.each([ProcedureStatus.Completed, ProcedureStatus.Terminated])(
            "adds a decision on a %s procedure",
            async (procedureStatus) => {
                // Arrange
                const { procedureId, procedureComplaintId } =
                    await createPublishedProcedureComplaint({
                        namePrefix: "AddDecision Ended",
                    });
                await procedureTestingRepository.setStatusAndSubmissionDeadline(
                    procedureId,
                    procedureStatus,
                    null,
                );
                const { documentId } =
                    await createComplaintPdfDocument(procedureComplaintId);

                // Act
                const result = await addProcedureComplaintDecisionAction(
                    buildAddProcedureComplaintDecisionInput(
                        procedureComplaintId,
                        documentId,
                    ),
                );

                // Assert
                expectSuccessResult(result);
                const procedure =
                    await procedureTestingRepository.findById(procedureId);
                expect(procedure?.status).toBe(procedureStatus);
            },
        );
    });

    describe("failure", () => {
        it("rejects a decision on a complaint that is not published", async () => {
            // Arrange
            const { procedureComplaintId } =
                await createFilledProcedureComplaint({
                    namePrefix: "AddDecision Filled",
                });
            const { documentId } =
                await createComplaintPdfDocument(procedureComplaintId);

            // Act
            const result = await addProcedureComplaintDecisionAction(
                buildAddProcedureComplaintDecisionInput(
                    procedureComplaintId,
                    documentId,
                ),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.complaintDecisionRequiresPublished,
            );
            expect(
                await procedureComplaintTestingRepository.findDecisions(
                    procedureComplaintId,
                ),
            ).toEqual([]);
        });

        it("rejects a decision document uploaded for another complaint and persists nothing", async () => {
            // Arrange
            const { procedureId, procedureComplaintId } =
                await createPublishedProcedureComplaint({
                    namePrefix: "AddDecision Foreign",
                });
            const other = await createProcedureComplaintAction({ procedureId });
            expectSuccessResult(other);
            const foreignDocument = await createComplaintPdfDocument(
                other.value.procedureComplaintId,
            );

            // Act
            const result = await addProcedureComplaintDecisionAction(
                buildAddProcedureComplaintDecisionInput(
                    procedureComplaintId,
                    foreignDocument.documentId,
                ),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(
                await procedureComplaintTestingRepository.findDecisions(
                    procedureComplaintId,
                ),
            ).toEqual([]);
        });

        it("rejects the complaint PDF itself as the decision document", async () => {
            // Arrange
            const { procedureComplaintId, complaintDocumentId } =
                await createPublishedProcedureComplaint({
                    namePrefix: "AddDecision Attached",
                });

            // Act
            const result = await addProcedureComplaintDecisionAction(
                buildAddProcedureComplaintDecisionInput(
                    procedureComplaintId,
                    complaintDocumentId,
                ),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["documentId"]],
            });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.complaintDocumentAlreadyAttached,
            );
            expect(
                await procedureComplaintTestingRepository.findDecisions(
                    procedureComplaintId,
                ),
            ).toEqual([]);
        });

        it("rejects a decision without a number", async () => {
            // Arrange
            const { procedureComplaintId } =
                await createPublishedProcedureComplaint({
                    namePrefix: "AddDecision NoNumber",
                });
            const { documentId } =
                await createComplaintPdfDocument(procedureComplaintId);

            // Act
            const result = await addProcedureComplaintDecisionAction(
                buildAddProcedureComplaintDecisionInput(
                    procedureComplaintId,
                    documentId,
                    { decisionNumber: null },
                ),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["decisionNumber"]],
            });
        });

        it("forbids an officer of another organization", async () => {
            // Arrange
            const { procedureComplaintId } =
                await createPublishedProcedureComplaint({
                    namePrefix: "AddDecision CrossOrg",
                });
            const { documentId } =
                await createComplaintPdfDocument(procedureComplaintId);
            await signInAsOtherConcedentOfficer();

            // Act & Assert
            await expect(
                addProcedureComplaintDecisionAction(
                    buildAddProcedureComplaintDecisionInput(
                        procedureComplaintId,
                        documentId,
                    ),
                ),
            ).rejects.toThrow();
            expect(
                await procedureComplaintTestingRepository.findDecisions(
                    procedureComplaintId,
                ),
            ).toEqual([]);
        });
    });
});
