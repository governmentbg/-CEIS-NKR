import { describe, expect, it } from "vitest";

import {
    BOOLEAN_FALSE,
    BOOLEAN_TRUE,
    buildClosingReportInput,
    createInitialFormState,
} from "../../components/closing-report-form-state";
import {
    AppealSubject,
    CpcAppealStatus,
} from "../../domain/closing-report-appeal";
import { ProcedureOutcome } from "../../domain/closing-report-options";
import { emptyClosingReportAnswers } from "../../domain/procedure-batch-closing-report";
import {
    completedOpenProcedureContext,
    completeOpenProcedureAnswers,
} from "./closing-report-fixtures";

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bc3";

describe("buildClosingReportInput", () => {
    describe("success", () => {
        it("sends the answers on screen for the procedure's own variant", () => {
            // Arrange
            const state = {
                ...createInitialFormState(completeOpenProcedureAnswers),
                applicationsAndOffersCount: "4",
                otherAwardCriteria: [
                    { key: "a", value: " Инвестиции " },
                    { key: "b", value: "  " },
                ],
            };

            // Act
            const input = buildClosingReportInput(
                procedureId,
                state,
                completedOpenProcedureContext,
            );

            // Assert
            expect(input).toEqual({
                ...completeOpenProcedureAnswers,
                procedureId,
                applicationsAndOffersCount: 4,
                otherAwardCriteria: ["Инвестиции"],
            });
        });

        it("drops answers the report does not ask of a terminated procedure without appeals", () => {
            // Arrange
            const initial = createInitialFormState({
                ...completeOpenProcedureAnswers,
                applicationsDeadline: new Date("2026-03-02T00:00:00.000Z"),
                finalOffersCount: 9,
                suspensionGrounds: ["Основание"],
            });
            const state = {
                ...initial,
                hasAppeals: BOOLEAN_FALSE,
                wasSuspended: BOOLEAN_TRUE,
                appeals: {
                    ...initial.appeals,
                    [AppealSubject.OpeningDecision]: {
                        ...initial.appeals[AppealSubject.OpeningDecision],
                        cpcStatus: CpcAppealStatus.Appealed,
                        cpcCaseNumber: "КЗК/1/2026",
                    },
                },
            };

            // Act
            const input = buildClosingReportInput(procedureId, state, {
                ...completedOpenProcedureContext,
                outcome: ProcedureOutcome.Terminated,
            });

            // Assert
            expect(input).toEqual({
                ...emptyClosingReportAnswers,
                procedureId,
                applicationsAndOffersDeadline:
                    completeOpenProcedureAnswers.applicationsAndOffersDeadline,
                concessionPaymentCriterion: true,
                concessionDurationCriterion: false,
                applicationsAndOffersCount: 3,
                smeParticipantsCount: 1,
                excludedArt99Count: 0,
                notEvaluatedArt102Count: 0,
                hasAppeals: false,
            });
        });
    });
});
