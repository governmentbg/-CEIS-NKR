import {
    type ClosingReportContext,
    ClosingReportParticipationForm,
    ClosingReportProcedureType,
    ProcedureBatchClosingReportStatus,
    ProcedureOutcome,
} from "../../domain/closing-report-options";
import {
    emptyClosingReportAnswers,
    ProcedureBatchClosingReport,
    type ProcedureBatchClosingReportAnswers,
} from "../../domain/procedure-batch-closing-report";

export const reportBatchId = "019ee082-1de6-7000-a92b-01af505a2bc1";
export const reportId = "019ee082-1de6-7000-a92b-01af505a2bc2";
export const reportUpdatedAt = new Date("2026-11-10T10:00:00.000Z");

export const completedOpenProcedureContext: ClosingReportContext = {
    outcome: ProcedureOutcome.Completed,
    procedureType: ClosingReportProcedureType.Open,
    requiresConcessionaireDetails: false,
    requiresConcessionDuration: false,
};

// The answers a completed open procedure needs and nothing more.
export const completeOpenProcedureAnswers: ProcedureBatchClosingReportAnswers =
    {
        ...emptyClosingReportAnswers,
        applicationsAndOffersDeadline: new Date("2026-03-02T00:00:00.000Z"),
        concessionPaymentCriterion: true,
        concessionDurationCriterion: false,
        applicationsAndOffersCount: 3,
        smeParticipantsCount: 1,
        excludedArt99Count: 0,
        notEvaluatedArt102Count: 0,
        rankedParticipants: [
            {
                name: "Първи участник ЕООД",
                registrationData: "123456789",
                nationality: "BGR",
                participationForm: ClosingReportParticipationForm.Independent,
            },
        ],
        hasAppeals: false,
        concessionaireIsSme: false,
        hasTermExtensions: false,
    };

export function buildReport(
    answers: ProcedureBatchClosingReportAnswers = completeOpenProcedureAnswers,
    status: ProcedureBatchClosingReportStatus = ProcedureBatchClosingReportStatus.Draft,
    updatedAt: Date = reportUpdatedAt,
): ProcedureBatchClosingReport {
    return new ProcedureBatchClosingReport({
        id: reportId,
        batchId: reportBatchId,
        status,
        updatedAt,
        ...answers,
    });
}
