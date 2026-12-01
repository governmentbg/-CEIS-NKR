import { expectSuccessResult } from "@/tests/default-assertions";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { terminateProcedureAction } from "../../../procedure/application/terminate-procedure/terminate-procedure.action";
import { procedureTestingRepository } from "../../../procedure/tests/integration/procedure-testing-repository";
import {
    createLiveProcedureWithTerminationDecision,
    reachSigned,
} from "../../../termination-decision/tests/integration/termination-decision-initial-data-factory";
import { closeProcedureBatchWithReportAction } from "../../application/close-procedure-batch-with-report/close-procedure-batch-with-report.action";
import { saveProcedureBatchClosingReportAction } from "../../application/save-procedure-batch-closing-report/save-procedure-batch-closing-report.action";
import type { ClosingReportAnswersFormInput } from "../../application/save-procedure-batch-closing-report/save-procedure-batch-closing-report.validation";
import { ClosingReportParticipationForm } from "../../domain/closing-report-options";

// Every answer the report can ask, so the same answers complete the report of
// a file whatever the type of its latest procedure and however it ended.
export const completeClosingReportAnswers: ClosingReportAnswersFormInput = {
    applicationsAndOffersDeadline: new Date("2026-03-02T00:00:00.000Z"),
    applicationsDeadline: new Date("2026-03-02T00:00:00.000Z"),
    preliminaryOffersDeadline: new Date("2026-03-16T00:00:00.000Z"),
    applicationsAndPreliminaryOffersDeadline: new Date(
        "2026-03-02T00:00:00.000Z",
    ),
    finalOffersDeadline: new Date("2026-04-01T00:00:00.000Z"),
    otherProcedureDeadlines: "30 дни от публикуване на обявлението",
    concessionPaymentCriterion: true,
    concessionDurationCriterion: false,
    otherAwardCriteria: ["Инвестиционна програма"],
    applicationsAndOffersCount: 3,
    smeParticipantsCount: 1,
    excludedArt99Count: 0,
    notEvaluatedArt102Count: 0,
    applicantsCount: 3,
    excludedArt106Count: 0,
    preliminaryOffersCount: 3,
    excludedArt109Count: 0,
    applicationsAndPreliminaryOffersCount: 3,
    excludedArt112Count: 0,
    finalOffersCount: 3,
    excludedParticipantsCount: 0,
    rankedParticipants: [
        {
            name: "Първи участник ЕООД",
            registrationData: "123456789",
            nationality: "BGR",
            participationForm: ClosingReportParticipationForm.Independent,
        },
    ],
    hasAppeals: false,
    openingDecisionAppeal: null,
    awardDecisionAppeal: null,
    otherActionAppeal: null,
    commissionDecisionAppeal: null,
    awardDecisionPreliminaryExecution: null,
    wasSuspended: null,
    suspensionGrounds: [],
    terminationDecisionPreliminaryExecution: null,
    concessionaireName: "Проектно дружество ЕАД",
    concessionaireEik: "987654321",
    concessionaireOtherRegistration: null,
    concessionaireNationality: "BGR",
    concessionaireParticipationForm: ClosingReportParticipationForm.Independent,
    concessionaireIsSme: false,
    concessionDurationMonths: 120,
    hasTermExtensions: false,
    termExtensionMonths: null,
    additionalInformation: null,
};

export type TerminatedProcedureInBatch = {
    readonly procedureId: string;
    readonly organizationId: string;
    readonly employeeUserId: string;
    readonly batchId: string;
};

// A file whose only procedure was opened and then terminated by a signed
// decision: every procedure in it has ended, so its report can be filled in
// and the file closed. Signs in as the file's concedent officer.
export async function createTerminatedProcedureInBatch(
    label: string,
): Promise<TerminatedProcedureInBatch> {
    const live = await createLiveProcedureWithTerminationDecision({
        organizationName: uniqueName(`Closing report ${label} Muni`),
        concedentName: uniqueName(`Closing report ${label} Concedent`),
        concessionName: uniqueName(`Closing report ${label} Concession`),
    });
    await reachSigned(live.terminationDecisionId);
    expectSuccessResult(
        await terminateProcedureAction({ procedureId: live.procedureId }),
    );

    const procedure = await procedureTestingRepository.findById(
        live.procedureId,
    );
    if (!procedure?.batchId) {
        throw new Error("Expected the terminated procedure to be in a batch.");
    }

    return {
        procedureId: live.procedureId,
        organizationId: live.organizationId,
        employeeUserId: live.employeeUserId,
        batchId: procedure.batchId,
    };
}

// Fills the report of the procedure's file completely and closes the file,
// through the real Server Actions, as the signed-in concedent officer.
export async function closeBatchWithCompleteReport(
    procedureId: string,
): Promise<void> {
    expectSuccessResult(
        await saveProcedureBatchClosingReportAction({
            procedureId,
            ...completeClosingReportAnswers,
        }),
    );
    expectSuccessResult(
        await closeProcedureBatchWithReportAction({ procedureId }),
    );
}
