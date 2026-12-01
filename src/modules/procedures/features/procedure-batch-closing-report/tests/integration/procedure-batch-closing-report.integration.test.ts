import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { applicationLogOperationType } from "@/building-blocks/application-log";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { applicationLogTestingRepository } from "@/tests/integration/application-log-testing-repository";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { deleteProcedureAction } from "../../../procedure/application/delete-procedure/delete-procedure.action";
import { getProcedureBatchView } from "../../../procedure/application/get-procedure-batch-view/get-procedure-batch-view";
import { terminateProcedureAction } from "../../../procedure/application/terminate-procedure/terminate-procedure.action";
import { ProcedureBatchStatus } from "../../../procedure/domain/procedure-batch-status";
import { createConcedentOfficer } from "../../../procedure/tests/integration/procedure-initial-data-factory";
import { procedureTestingRepository } from "../../../procedure/tests/integration/procedure-testing-repository";
import { createTerminationDecisionAction } from "../../../termination-decision/application/create-termination-decision/create-termination-decision.action";
import { RepeatProcedureConditionType } from "../../../termination-decision/domain/repeat-procedure-condition-type";
import { TerminationDecisionType } from "../../../termination-decision/domain/termination-decision-type";
import {
    createLiveProcedureWithTerminationDecision,
    reachSigned,
    TERMINATION_DECISION_DATE,
    TERMINATION_DECISION_NUMBER,
} from "../../../termination-decision/tests/integration/termination-decision-initial-data-factory";
import { closeProcedureBatchWithReportAction } from "../../application/close-procedure-batch-with-report/close-procedure-batch-with-report.action";
import { loadClosingReportSource } from "../../application/closing-report-source";
import { exportProcedureBatchClosingReportPdfAction } from "../../application/export-procedure-batch-closing-report-pdf/export-procedure-batch-closing-report-pdf.action";
import { saveProcedureBatchClosingReportAction } from "../../application/save-procedure-batch-closing-report/save-procedure-batch-closing-report.action";
import { closingReportDocumentFileName } from "../../documents/procedure-batch-closing-report-document-content";
import { ProcedureBatchClosingReportStatus } from "../../domain/closing-report-options";
import {
    closeBatchWithCompleteReport,
    completeClosingReportAnswers,
    createTerminatedProcedureInBatch,
} from "./closing-report-initial-data-factory";
import { closingReportTestingRepository } from "./closing-report-testing-repository";

async function createLiveProcedure(label: string) {
    return createLiveProcedureWithTerminationDecision({
        organizationName: uniqueName(`Closing report ${label} Muni`),
        concedentName: uniqueName(`Closing report ${label} Concedent`),
        concessionName: uniqueName(`Closing report ${label} Concession`),
    });
}

describe("saveProcedureBatchClosingReportAction", { timeout: 180_000 }, () => {
    describe("success", () => {
        it("saves the report of a file whose procedures have ended and logs the save", async () => {
            // Arrange
            const { procedureId, batchId, employeeUserId } =
                await createTerminatedProcedureInBatch("Save");
            const additionalInformation = "Процедурата е прекратена.";

            // Act
            const result = await saveProcedureBatchClosingReportAction({
                procedureId,
                ...completeClosingReportAnswers,
                additionalInformation,
            });

            // Assert
            expectSuccessResult(result);
            const report =
                await closingReportTestingRepository.findByBatchId(batchId);
            expect(report?.status).toBe(
                ProcedureBatchClosingReportStatus.Draft,
            );
            expect(report?.additionalInformation).toBe(additionalInformation);
            expect(report?.finalOffersCount).toBe(
                completeClosingReportAnswers.finalOffersCount,
            );
            const logEntry =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.saveProcedureBatchClosingReport,
                        contextKey: "batchId",
                        contextValue: batchId,
                    },
                );
            expect(logEntry?.createdByUserId).toBe(employeeUserId);
        });
    });

    describe("failure", () => {
        it("refuses a file with a procedure still running", async () => {
            // Arrange
            const { procedureId } = await createLiveProcedure("SaveLive");

            // Act
            const result = await saveProcedureBatchClosingReportAction({
                procedureId,
                ...completeClosingReportAnswers,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.batchNotClosable,
            );
        });

        it("rejects a negative count", async () => {
            // Arrange
            const { procedureId, batchId } =
                await createTerminatedProcedureInBatch("SaveInvalid");

            // Act
            const result = await saveProcedureBatchClosingReportAction({
                procedureId,
                ...completeClosingReportAnswers,
                finalOffersCount: -1,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.issues?.[0]?.path).toEqual([
                "finalOffersCount",
            ]);
            expect(
                await closingReportTestingRepository.findByBatchId(batchId),
            ).toBeNull();
        });

        it("rejects an officer of another organization", async () => {
            // Arrange
            const { procedureId, batchId } =
                await createTerminatedProcedureInBatch("SaveTenant");
            await createConcedentOfficer({
                organizationName: uniqueName("Closing report Other Muni"),
                concedentName: uniqueName("Closing report Other Concedent"),
            });

            // Act / Assert
            await expect(
                saveProcedureBatchClosingReportAction({
                    procedureId,
                    ...completeClosingReportAnswers,
                }),
            ).rejects.toThrow();
            expect(
                await closingReportTestingRepository.findByBatchId(batchId),
            ).toBeNull();
        });
    });
});

describe("closeProcedureBatchWithReportAction", { timeout: 180_000 }, () => {
    describe("success", () => {
        it("closes the file with its report as the closing document and submits the report", async () => {
            // Arrange
            const { procedureId, batchId, employeeUserId } =
                await createTerminatedProcedureInBatch("Close");
            expectSuccessResult(
                await saveProcedureBatchClosingReportAction({
                    procedureId,
                    ...completeClosingReportAnswers,
                }),
            );

            // Act
            const result = await closeProcedureBatchWithReportAction({
                procedureId,
            });

            // Assert
            expectSuccessResult(result);
            const batch =
                await procedureTestingRepository.findBatchById(batchId);
            expect(batch?.status).toBe(ProcedureBatchStatus.Closed);
            expect(batch?.closedOn).not.toBeNull();
            const closingDocument = batch?.closingDocumentId
                ? await closingReportTestingRepository.findDocumentName(
                      batch.closingDocumentId,
                  )
                : null;
            expect(closingDocument).toEqual({
                name: closingReportDocumentFileName,
                scopeId: batchId,
            });
            const report =
                await closingReportTestingRepository.findByBatchId(batchId);
            expect(report?.status).toBe(
                ProcedureBatchClosingReportStatus.Submitted,
            );
            const logEntry =
                await applicationLogTestingRepository.findByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.closeProcedureBatch,
                        contextKey: "batchId",
                        contextValue: batchId,
                    },
                );
            expect(logEntry?.createdByUserId).toBe(employeeUserId);
        });

        it("closes the file from the original once its repeat draft was deleted", async () => {
            // Arrange
            const live = await createLiveProcedure("CloseDeletedRepeat");
            await reachSigned(live.terminationDecisionId, {
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndRepeatProcedure,
                repeatProcedureConditionType:
                    RepeatProcedureConditionType.SameConditionsExceptDeadlines,
            });
            const terminateResult = await terminateProcedureAction({
                procedureId: live.procedureId,
            });
            expectSuccessResult(terminateResult);
            const { repeatProcedureId } = terminateResult.value;
            if (!repeatProcedureId) {
                throw new Error("Expected the termination to create a repeat.");
            }
            expectSuccessResult(
                await deleteProcedureAction({ procedureId: repeatProcedureId }),
            );
            const original = await procedureTestingRepository.findById(
                live.procedureId,
            );

            // Act
            const saveResult = await saveProcedureBatchClosingReportAction({
                procedureId: live.procedureId,
                ...completeClosingReportAnswers,
            });
            const closeResult = await closeProcedureBatchWithReportAction({
                procedureId: live.procedureId,
            });

            // Assert
            expectSuccessResult(saveResult);
            expectSuccessResult(closeResult);
            const batch = original?.batchId
                ? await procedureTestingRepository.findBatchById(
                      original.batchId,
                  )
                : null;
            expect(batch?.status).toBe(ProcedureBatchStatus.Closed);
        });

        // A double-click fires the action twice; the report and batch row
        // locks let exactly one closing through.
        it("lets exactly one of two simultaneous closings through", async () => {
            // Arrange
            const { procedureId, batchId } =
                await createTerminatedProcedureInBatch("CloseRace");
            expectSuccessResult(
                await saveProcedureBatchClosingReportAction({
                    procedureId,
                    ...completeClosingReportAnswers,
                }),
            );

            // Act
            const results = await Promise.all([
                closeProcedureBatchWithReportAction({ procedureId }),
                closeProcedureBatchWithReportAction({ procedureId }),
            ]);

            // Assert
            expect(results.filter((result) => result.isSuccess)).toHaveLength(
                1,
            );
            expect(
                await applicationLogTestingRepository.countByOperationAndContextValue(
                    {
                        operationType:
                            applicationLogOperationType.closeProcedureBatch,
                        contextKey: "batchId",
                        contextValue: batchId,
                    },
                ),
            ).toBe(1);
        });
    });

    describe("failure", () => {
        it("requires a saved report", async () => {
            // Arrange
            const { procedureId, batchId } =
                await createTerminatedProcedureInBatch("CloseNoReport");

            // Act
            const result = await closeProcedureBatchWithReportAction({
                procedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.closingReportRequired,
            );
            const batch =
                await procedureTestingRepository.findBatchById(batchId);
            expect(batch?.status).toBe(ProcedureBatchStatus.Open);
        });

        it("reports the missing answers of an incomplete report", async () => {
            // Arrange
            const { procedureId, batchId } =
                await createTerminatedProcedureInBatch("CloseIncomplete");
            expectSuccessResult(
                await saveProcedureBatchClosingReportAction({
                    procedureId,
                    ...completeClosingReportAnswers,
                    concessionPaymentCriterion: null,
                }),
            );

            // Act
            const result = await closeProcedureBatchWithReportAction({
                procedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.closingReportIncomplete,
            );
            expect(result.error.issues).toEqual([
                {
                    path: ["concessionPaymentCriterion"],
                    messageKeyword: str.core.validation.required,
                },
            ]);
            const batch =
                await procedureTestingRepository.findBatchById(batchId);
            expect(batch?.status).toBe(ProcedureBatchStatus.Open);
            expect(batch?.closingDocumentId).toBeNull();
        });

        it("refuses a file that is already closed", async () => {
            // Arrange
            const { procedureId, batchId } =
                await createTerminatedProcedureInBatch("CloseTwice");
            await closeBatchWithCompleteReport(procedureId);
            const closedBatch =
                await procedureTestingRepository.findBatchById(batchId);

            // Act
            const result = await closeProcedureBatchWithReportAction({
                procedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.batchNotOpen,
            );
            const batch =
                await procedureTestingRepository.findBatchById(batchId);
            expect(batch?.closingDocumentId).toBe(
                closedBatch?.closingDocumentId,
            );
        });

        it("rejects an officer of another organization", async () => {
            // Arrange
            const { procedureId, batchId } =
                await createTerminatedProcedureInBatch("CloseTenant");
            expectSuccessResult(
                await saveProcedureBatchClosingReportAction({
                    procedureId,
                    ...completeClosingReportAnswers,
                }),
            );
            await createConcedentOfficer({
                organizationName: uniqueName("Closing report Close Other Muni"),
                concedentName: uniqueName(
                    "Closing report Close Other Concedent",
                ),
            });

            // Act / Assert
            await expect(
                closeProcedureBatchWithReportAction({ procedureId }),
            ).rejects.toThrow();
            const batch =
                await procedureTestingRepository.findBatchById(batchId);
            expect(batch?.status).toBe(ProcedureBatchStatus.Open);
        });
    });
});

describe("exportProcedureBatchClosingReportPdfAction", {
    timeout: 180_000,
}, () => {
    describe("success", () => {
        it("renders the saved report as a PDF", async () => {
            // Arrange
            const { procedureId } =
                await createTerminatedProcedureInBatch("Export");
            expectSuccessResult(
                await saveProcedureBatchClosingReportAction({
                    procedureId,
                    ...completeClosingReportAnswers,
                }),
            );

            // Act
            const result = await exportProcedureBatchClosingReportPdfAction({
                procedureId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.fileName).toBe(closingReportDocumentFileName);
            expect(
                Buffer.from(result.value.contentBase64, "base64")
                    .subarray(0, 5)
                    .toString(),
            ).toBe("%PDF-");
        });
    });

    describe("failure", () => {
        it("refuses a file with a procedure still running", async () => {
            // Arrange
            const { procedureId } = await createLiveProcedure("ExportLive");

            // Act
            const result = await exportProcedureBatchClosingReportPdfAction({
                procedureId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.procedures.errors.batchNotClosable,
            );
        });
    });
});

describe("loadClosingReportSource", { timeout: 180_000 }, () => {
    describe("success", () => {
        it("cites the decision that terminated the predecessor as the opening act of a repeat that ended the file", async () => {
            // Arrange
            const live = await createLiveProcedure("RepeatOpeningAct");
            await reachSigned(live.terminationDecisionId, {
                terminationDecisionType:
                    TerminationDecisionType.TerminateAndRepeatProcedure,
                repeatProcedureConditionType:
                    RepeatProcedureConditionType.SameConditionsExceptDeadlines,
            });
            const firstTermination = await terminateProcedureAction({
                procedureId: live.procedureId,
            });
            expectSuccessResult(firstTermination);
            const repeatProcedureId = firstTermination.value
                .repeatProcedureId as string;
            await procedureTestingRepository.markOpenForSubmission(
                repeatProcedureId,
            );
            const repeatDecision = await createTerminationDecisionAction({
                procedureId: repeatProcedureId,
            });
            expectSuccessResult(repeatDecision);
            await reachSigned(
                repeatDecision.value.terminationDecisionId,
                {},
                {
                    decisionNumber: "TD-43/2026",
                    decisionDate: new Date("2026-08-03T09:00:00.000Z"),
                },
            );
            expectSuccessResult(
                await terminateProcedureAction({
                    procedureId: repeatProcedureId,
                }),
            );
            const batch = await getProcedureBatchView(repeatProcedureId);
            if (!batch) {
                throw new Error("Expected the repeat to belong to a file.");
            }

            // Act
            const source = await loadClosingReportSource(batch);

            // Assert
            expect(source?.latestProcedureId).toBe(repeatProcedureId);
            expect(source?.openingDecision).toEqual({
                kind: "repeatTerminationDecision",
                number: TERMINATION_DECISION_NUMBER,
                date: TERMINATION_DECISION_DATE,
            });
        });
    });
});
