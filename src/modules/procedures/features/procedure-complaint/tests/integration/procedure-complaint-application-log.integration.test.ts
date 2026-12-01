import { describe, expect, it } from "vitest";

import {
    applicationLogModuleType,
    applicationLogOperationType,
} from "@/building-blocks/application-log";
import { expectSuccessResult } from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";

import { addProcedureComplaintDecisionAction } from "../../application/add-procedure-complaint-decision/add-procedure-complaint-decision.action";
import { publishProcedureComplaintAction } from "../../application/publish-procedure-complaint/publish-procedure-complaint.action";
import { ComplaintReviewBody } from "../../domain/complaint-review-body";
import { ProcedureComplaintDecisionType } from "../../domain/procedure-complaint-decision-type";
import {
    buildAddProcedureComplaintDecisionInput,
    buildFillProcedureComplaintInput,
    createComplaintPdfDocument,
    createFilledProcedureComplaint,
    createPublishedProcedureComplaint,
} from "./procedure-complaint-initial-data-factory";

describe("publishProcedureComplaintAction", { timeout: 180_000 }, () => {
    describe("success", () => {
        it("records a PublishProcedureComplaint entry and no SuspendProcedure entry", async () => {
            // Arrange
            const {
                procedureId,
                procedureComplaintId,
                complaintDocumentId,
                employeeUserId,
            } = await createFilledProcedureComplaint({
                namePrefix: "AppLogPublish",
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
            const [publishEntry, suspendEntryCount] = await Promise.all([
                applicationLogTestingRepository.findByOperationAndContextValue({
                    operationType:
                        applicationLogOperationType.publishProcedureComplaint,
                    contextKey: "complaintId",
                    contextValue: procedureComplaintId,
                }),
                applicationLogTestingRepository.countByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.suspendProcedure,
                        contextKey: "procedureId",
                        contextValue: procedureId,
                    },
                ),
            ]);
            expect(publishEntry?.moduleType).toBe(
                applicationLogModuleType.procedure,
            );
            expect(publishEntry?.createdByUserId).toBe(employeeUserId);
            expect(publishEntry?.context).toEqual({
                procedureId,
                complaintId: procedureComplaintId,
            });
            expect(suspendEntryCount).toBe(0);
        });
    });
});

describe("addProcedureComplaintDecisionAction", { timeout: 180_000 }, () => {
    describe("success", () => {
        it("records a RecordProcedureComplaintDecision entry with the type and the reviewing body", async () => {
            // Arrange
            const { procedureId, procedureComplaintId, employeeUserId } =
                await createPublishedProcedureComplaint({
                    namePrefix: "AppLogDecision",
                });
            const decisionDocument =
                await createComplaintPdfDocument(procedureComplaintId);
            const type = ProcedureComplaintDecisionType.Ruling;
            const reviewBody = ComplaintReviewBody.Sac;

            // Act
            const result = await addProcedureComplaintDecisionAction(
                buildAddProcedureComplaintDecisionInput(
                    procedureComplaintId,
                    decisionDocument.documentId,
                    { type, reviewBody },
                ),
            );

            // Assert
            expectSuccessResult(result);
            const decisionEntry =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.recordProcedureComplaintDecision,
                        contextKey: "complaintId",
                        contextValue: procedureComplaintId,
                    },
                );
            expect(decisionEntry?.moduleType).toBe(
                applicationLogModuleType.procedure,
            );
            expect(decisionEntry?.createdByUserId).toBe(employeeUserId);
            expect(decisionEntry?.context).toEqual({
                procedureId,
                complaintId: procedureComplaintId,
                decisionId: result.value.decisionId,
                type,
                reviewBody,
            });
        });
    });
});
