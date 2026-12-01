import { describe, expect, it } from "vitest";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import { validation } from "@/building-blocks/domain/validation";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import {
    AppealSubject,
    CpcAppealStatus,
    emptyClosingReportAppeal,
} from "../../domain/closing-report-appeal";
import {
    ClosingReportProcedureType,
    ProcedureBatchClosingReportStatus,
    ProcedureOutcome,
} from "../../domain/closing-report-options";
import {
    closingReportShortTextMaxLength,
    emptyClosingReportAnswers,
    ProcedureBatchClosingReport,
} from "../../domain/procedure-batch-closing-report";
import {
    buildReport,
    completedOpenProcedureContext,
    completeOpenProcedureAnswers,
    reportBatchId,
} from "./closing-report-fixtures";

function issuePaths(result: {
    error: { issues?: readonly { path: readonly (string | number)[] }[] };
}) {
    return (result.error.issues ?? []).map((issue) => issue.path.join("."));
}

describe("ProcedureBatchClosingReport.create", () => {
    describe("success", () => {
        it("creates a draft report holding the answers", () => {
            // Arrange
            const answers = completeOpenProcedureAnswers;

            // Act
            const result = ProcedureBatchClosingReport.create({
                batchId: reportBatchId,
                answers,
            });

            // Assert
            expectSuccessResult(result);
            const { report } = result.value;
            expect(report.batchId).toBe(reportBatchId);
            expect(report.status).toBe(ProcedureBatchClosingReportStatus.Draft);
            expect(report.answers).toEqual(answers);
        });
    });

    describe("failure", () => {
        it("rejects a negative participant count", () => {
            // Arrange
            const answers = {
                ...emptyClosingReportAnswers,
                applicationsAndOffersCount: -1,
            };

            // Act
            const result = ProcedureBatchClosingReport.create({
                batchId: reportBatchId,
                answers,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(issuePaths(result)).toEqual(["applicationsAndOffersCount"]);
        });
    });
});

describe("ProcedureBatchClosingReport.updateAnswers", () => {
    describe("success", () => {
        it("replaces the answers of a draft", () => {
            // Arrange
            const report = buildReport(emptyClosingReportAnswers);

            // Act
            const result = report.updateAnswers(completeOpenProcedureAnswers);

            // Assert
            expectSuccessResult(result);
            expect(report.answers).toEqual(completeOpenProcedureAnswers);
        });
    });

    describe("failure", () => {
        it("refuses to change a submitted report", () => {
            // Arrange
            const report = buildReport(
                completeOpenProcedureAnswers,
                ProcedureBatchClosingReportStatus.Submitted,
            );

            // Act
            const result = report.updateAnswers(emptyClosingReportAnswers);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.closingReportSubmitted,
            );
            expect(report.answers).toEqual(completeOpenProcedureAnswers);
        });

        it("rejects a ranked participant name longer than allowed", () => {
            // Arrange
            const report = buildReport(emptyClosingReportAnswers);
            const answers = {
                ...completeOpenProcedureAnswers,
                rankedParticipants: [
                    {
                        ...completeOpenProcedureAnswers.rankedParticipants[0],
                        name: "А".repeat(closingReportShortTextMaxLength + 1),
                    },
                ],
            };

            // Act
            const result = report.updateAnswers(answers);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(issuePaths(result)).toEqual(["rankedParticipants.0.name"]);
            expect(report.answers).toEqual(emptyClosingReportAnswers);
        });

        it("rejects a КЗК result the appeal point does not offer", () => {
            // Arrange
            const report = buildReport(emptyClosingReportAnswers);
            const answers = {
                ...completeOpenProcedureAnswers,
                openingDecisionAppeal: {
                    ...emptyClosingReportAppeal,
                    cpcResult: "UNLAWFUL_WITHOUT_CANCELLATION" as const,
                },
            };

            // Act
            const result = report.updateAnswers(answers);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(issuePaths(result)).toEqual([
                `${AppealSubject.OpeningDecision}.cpcResult`,
            ]);
        });
    });
});

describe("ProcedureBatchClosingReport.validateCompleteness", () => {
    describe("success", () => {
        it("accepts a completed open procedure with every applicable answer", () => {
            // Arrange
            const report = buildReport();

            // Act
            const result = report.validateCompleteness(
                completedOpenProcedureContext,
            );

            // Assert
            expectSuccessResult(result);
        });

        it("asks a terminated procedure for neither ranked participants nor results", () => {
            // Arrange
            const report = buildReport({
                ...completeOpenProcedureAnswers,
                rankedParticipants: [],
                concessionaireIsSme: null,
                hasTermExtensions: null,
            });

            // Act
            const result = report.validateCompleteness({
                ...completedOpenProcedureContext,
                outcome: ProcedureOutcome.Terminated,
            });

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("requires the deadlines and counts of the procedure's own type", () => {
            // Arrange
            const report = buildReport();

            // Act
            const result = report.validateCompleteness({
                ...completedOpenProcedureContext,
                procedureType: ClosingReportProcedureType.CompetitiveDialogue,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.closingReportIncomplete,
            );
            expect(issuePaths(result)).toEqual([
                "applicationsAndPreliminaryOffersDeadline",
                "finalOffersDeadline",
                "applicationsAndPreliminaryOffersCount",
                "excludedArt112Count",
                "finalOffersCount",
            ]);
        });

        it("requires every ranked participant's details and at least one participant", () => {
            // Arrange
            const report = buildReport({
                ...completeOpenProcedureAnswers,
                rankedParticipants: [
                    {
                        name: " ",
                        registrationData: "123",
                        nationality: "BGR",
                        participationForm: null,
                    },
                ],
            });
            const emptyReport = buildReport({
                ...completeOpenProcedureAnswers,
                rankedParticipants: [],
            });

            // Act
            const result = report.validateCompleteness(
                completedOpenProcedureContext,
            );
            const emptyResult = emptyReport.validateCompleteness(
                completedOpenProcedureContext,
            );

            // Assert
            expectFailureResult(result);
            expect(issuePaths(result)).toEqual([
                "rankedParticipants.0.name",
                "rankedParticipants.0.participationForm",
            ]);
            expectFailureResult(emptyResult);
            expect(issuePaths(emptyResult)).toEqual(["rankedParticipants"]);
        });

        it("requires the appeal points of an appealed procedure, the commission point only where it applies", () => {
            // Arrange
            const report = buildReport({
                ...completeOpenProcedureAnswers,
                hasAppeals: true,
                openingDecisionAppeal: {
                    ...emptyClosingReportAppeal,
                    cpcStatus: CpcAppealStatus.Appealed,
                },
                awardDecisionAppeal: {
                    ...emptyClosingReportAppeal,
                    cpcStatus: CpcAppealStatus.NotAppealed,
                },
                otherActionAppeal: {
                    ...emptyClosingReportAppeal,
                    cpcStatus: CpcAppealStatus.AppealedWithoutProceedings,
                    cpcActNumber: "15",
                    cpcActDate: new Date("2026-04-01T00:00:00.000Z"),
                    sacAppealed: true,
                },
                wasSuspended: true,
            });

            // Act
            const result = report.validateCompleteness(
                completedOpenProcedureContext,
            );

            // Assert
            expectFailureResult(result);
            expect(issuePaths(result)).toEqual([
                "openingDecisionAppeal.cpcCaseNumber",
                "openingDecisionAppeal.cpcActType",
                "openingDecisionAppeal.cpcActNumber",
                "openingDecisionAppeal.cpcActDate",
                "openingDecisionAppeal.cpcResult",
                "openingDecisionAppeal.sacAppealed",
                "otherActionAppeal.sacCaseNumber",
                "otherActionAppeal.sacActType",
                "otherActionAppeal.sacActNumber",
                "otherActionAppeal.sacActDate",
                "otherActionAppeal.sacResult",
                "awardDecisionPreliminaryExecution",
                "suspensionGrounds",
            ]);
        });

        it("requires the termination preliminary-enforcement answer of an appealed terminated procedure", () => {
            // Arrange
            const notAppealed = {
                ...emptyClosingReportAppeal,
                cpcStatus: CpcAppealStatus.NotAppealed,
            };
            const report = buildReport({
                ...completeOpenProcedureAnswers,
                hasAppeals: true,
                openingDecisionAppeal: notAppealed,
                awardDecisionAppeal: notAppealed,
                otherActionAppeal: notAppealed,
                awardDecisionPreliminaryExecution: "NOT_REQUESTED",
                wasSuspended: false,
            });

            // Act
            const result = report.validateCompleteness({
                ...completedOpenProcedureContext,
                outcome: ProcedureOutcome.Terminated,
            });

            // Assert
            expectFailureResult(result);
            expect(issuePaths(result)).toEqual([
                "terminationDecisionPreliminaryExecution",
            ]);
        });

        it("requires the concessionaire, the term and the extensions the award decision leaves open", () => {
            // Arrange
            const report = buildReport({
                ...completeOpenProcedureAnswers,
                hasTermExtensions: true,
            });

            // Act
            const result = report.validateCompleteness({
                ...completedOpenProcedureContext,
                requiresConcessionaireDetails: true,
                requiresConcessionDuration: true,
            });

            // Assert
            expectFailureResult(result);
            expect(issuePaths(result)).toEqual([
                "concessionaireName",
                "concessionaireNationality",
                "concessionaireParticipationForm",
                "concessionDurationMonths",
                "termExtensionMonths",
            ]);
            expect(
                result.error.issues?.every(
                    (issue) =>
                        issue.messageKeyword === validation.keywords.required,
                ),
            ).toBe(true);
        });
    });
});

describe("ProcedureBatchClosingReport.submit", () => {
    describe("success", () => {
        it("submits a complete draft", () => {
            // Arrange
            const report = buildReport();

            // Act
            const result = report.submit(completedOpenProcedureContext);

            // Assert
            expectSuccessResult(result);
            expect(report.status).toBe(
                ProcedureBatchClosingReportStatus.Submitted,
            );
            expect(report.isSubmitted).toBe(true);
        });
    });

    describe("failure", () => {
        it("keeps an incomplete report a draft", () => {
            // Arrange
            const report = buildReport(emptyClosingReportAnswers);

            // Act
            const result = report.submit(completedOpenProcedureContext);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(report.status).toBe(ProcedureBatchClosingReportStatus.Draft);
        });

        it("refuses to submit a report twice", () => {
            // Arrange
            const report = buildReport(
                completeOpenProcedureAnswers,
                ProcedureBatchClosingReportStatus.Submitted,
            );

            // Act
            const result = report.submit(completedOpenProcedureContext);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.closingReportSubmitted,
            );
        });
    });
});
