import { parseDecimalInput } from "@/building-blocks/application/format";
import type { Keyword } from "@/building-blocks/application/localization-client";
import { str } from "@/building-blocks/application/localization-client";
import type { SaveProcedureBatchClosingReportFormInput } from "../application/save-procedure-batch-closing-report/save-procedure-batch-closing-report.validation";
import {
    type AppealActType,
    AppealSubject,
    type ClosingReportAppeal,
    type CpcAppealResult,
    CpcAppealStatus,
    type SacAppealResult,
} from "../domain/closing-report-appeal";
import {
    type ClosingReportContext,
    type ClosingReportParticipationForm,
    type ClosingReportPreliminaryExecution,
    ClosingReportProcedureType,
    hasCommissionDecisionAppeal,
    ProcedureOutcome,
    resolveReportProcedureType,
} from "../domain/closing-report-options";
import type { ProcedureBatchClosingReportAnswers } from "../domain/procedure-batch-closing-report";

export const BOOLEAN_TRUE = "true";
export const BOOLEAN_FALSE = "false";

const fields = str.procedures.batch.closingReport.fields;

export type DateFieldKey =
    | "applicationsAndOffersDeadline"
    | "applicationsDeadline"
    | "preliminaryOffersDeadline"
    | "applicationsAndPreliminaryOffersDeadline"
    | "finalOffersDeadline";

export type CountFieldKey =
    | "applicationsAndOffersCount"
    | "smeParticipantsCount"
    | "excludedArt99Count"
    | "notEvaluatedArt102Count"
    | "applicantsCount"
    | "excludedArt106Count"
    | "preliminaryOffersCount"
    | "excludedArt109Count"
    | "applicationsAndPreliminaryOffersCount"
    | "excludedArt112Count"
    | "finalOffersCount"
    | "excludedParticipantsCount";

export type BooleanFieldKey =
    | "concessionPaymentCriterion"
    | "concessionDurationCriterion"
    | "hasAppeals"
    | "wasSuspended"
    | "concessionaireIsSme"
    | "hasTermExtensions";

export type TextRow = {
    readonly key: string;
    readonly value: string;
};

export type RankedParticipantRow = {
    readonly key: string;
    readonly name: string;
    readonly registrationData: string;
    readonly nationality: string | null;
    readonly participationForm: string | null;
};

export type AppealState = {
    readonly cpcStatus: string | null;
    readonly cpcCaseNumber: string;
    readonly cpcActType: string | null;
    readonly cpcActNumber: string;
    readonly cpcActDate: Date | null;
    readonly cpcResult: string | null;
    readonly sacAppealed: string;
    readonly sacCaseNumber: string;
    readonly sacActType: string | null;
    readonly sacActNumber: string;
    readonly sacActDate: Date | null;
    readonly sacResult: string | null;
};

export type ClosingReportFormState = Readonly<
    Record<DateFieldKey, Date | null> &
        Record<CountFieldKey, string> &
        Record<BooleanFieldKey, string> & {
            otherProcedureDeadlines: string;
            otherAwardCriteria: readonly TextRow[];
            rankedParticipants: readonly RankedParticipantRow[];
            appeals: Readonly<Record<AppealSubject, AppealState>>;
            awardDecisionPreliminaryExecution: string | null;
            suspensionGrounds: readonly TextRow[];
            terminationDecisionPreliminaryExecution: string | null;
            concessionaireName: string;
            concessionaireEik: string;
            concessionaireOtherRegistration: string;
            concessionaireNationality: string | null;
            concessionaireParticipationForm: string | null;
            concessionDurationMonths: string;
            termExtensionMonths: string;
            additionalInformation: string;
        }
>;

export const deadlineFieldsByProcedureType: Readonly<
    Record<
        ClosingReportProcedureType,
        readonly { readonly key: DateFieldKey; readonly label: Keyword }[]
    >
> = {
    [ClosingReportProcedureType.Open]: [
        {
            key: "applicationsAndOffersDeadline",
            label: fields.applicationsAndOffersDeadline,
        },
    ],
    [ClosingReportProcedureType.CompetitiveNegotiation]: [
        { key: "applicationsDeadline", label: fields.applicationsDeadline },
        {
            key: "preliminaryOffersDeadline",
            label: fields.preliminaryOffersDeadline,
        },
        { key: "finalOffersDeadline", label: fields.finalOffersDeadline },
    ],
    [ClosingReportProcedureType.CompetitiveDialogue]: [
        {
            key: "applicationsAndPreliminaryOffersDeadline",
            label: fields.applicationsAndPreliminaryOffersDeadline,
        },
        { key: "finalOffersDeadline", label: fields.finalOffersDeadline },
    ],
    [ClosingReportProcedureType.SocialSpecific]: [],
};

export const countFieldsByProcedureType: Readonly<
    Record<
        ClosingReportProcedureType,
        readonly { readonly key: CountFieldKey; readonly label: Keyword }[]
    >
> = {
    [ClosingReportProcedureType.Open]: [
        {
            key: "applicationsAndOffersCount",
            label: fields.applicationsAndOffersCount,
        },
        { key: "smeParticipantsCount", label: fields.smeParticipantsCount },
        { key: "excludedArt99Count", label: fields.excludedArt99Count },
        {
            key: "notEvaluatedArt102Count",
            label: fields.notEvaluatedArt102Count,
        },
    ],
    [ClosingReportProcedureType.CompetitiveNegotiation]: [
        { key: "applicantsCount", label: fields.applicantsCount },
        { key: "excludedArt106Count", label: fields.excludedArt106Count },
        { key: "preliminaryOffersCount", label: fields.preliminaryOffersCount },
        { key: "excludedArt109Count", label: fields.excludedArt109Count },
        { key: "finalOffersCount", label: fields.finalOffersCount },
    ],
    [ClosingReportProcedureType.CompetitiveDialogue]: [
        {
            key: "applicationsAndPreliminaryOffersCount",
            label: fields.applicationsAndPreliminaryOffersCount,
        },
        { key: "excludedArt112Count", label: fields.excludedArt112Count },
        { key: "finalOffersCount", label: fields.finalOffersCount },
    ],
    [ClosingReportProcedureType.SocialSpecific]: [
        { key: "finalOffersCount", label: fields.finalOffersCount },
        {
            key: "excludedParticipantsCount",
            label: fields.excludedParticipantsCount,
        },
    ],
};

const allDateKeys: readonly DateFieldKey[] = [
    "applicationsAndOffersDeadline",
    "applicationsDeadline",
    "preliminaryOffersDeadline",
    "applicationsAndPreliminaryOffersDeadline",
    "finalOffersDeadline",
];

const allCountKeys: readonly CountFieldKey[] = [
    "applicationsAndOffersCount",
    "smeParticipantsCount",
    "excludedArt99Count",
    "notEvaluatedArt102Count",
    "applicantsCount",
    "excludedArt106Count",
    "preliminaryOffersCount",
    "excludedArt109Count",
    "applicationsAndPreliminaryOffersCount",
    "excludedArt112Count",
    "finalOffersCount",
    "excludedParticipantsCount",
];

export function getAppealSubjects(
    context: ClosingReportContext,
): readonly AppealSubject[] {
    return Object.values(AppealSubject).filter(
        (subject) =>
            subject !== AppealSubject.CommissionDecision ||
            hasCommissionDecisionAppeal(context),
    );
}

export function createRowKey(): string {
    return crypto.randomUUID();
}

export function toBooleanState(value: boolean | null): string {
    if (value === null) {
        return "";
    }

    return value ? BOOLEAN_TRUE : BOOLEAN_FALSE;
}

function fromBooleanState(value: string): boolean | null {
    return value === "" ? null : value === BOOLEAN_TRUE;
}

function toNumberState(value: number | null): string {
    return value === null ? "" : String(value);
}

function emptyToNull(value: string): string | null {
    const text = value.trim();
    return text === "" ? null : text;
}

export function emptyAppealState(): AppealState {
    return {
        cpcStatus: null,
        cpcCaseNumber: "",
        cpcActType: null,
        cpcActNumber: "",
        cpcActDate: null,
        cpcResult: null,
        sacAppealed: "",
        sacCaseNumber: "",
        sacActType: null,
        sacActNumber: "",
        sacActDate: null,
        sacResult: null,
    };
}

function toAppealState(appeal: ClosingReportAppeal | null): AppealState {
    if (appeal === null) {
        return emptyAppealState();
    }

    return {
        cpcStatus: appeal.cpcStatus,
        cpcCaseNumber: appeal.cpcCaseNumber ?? "",
        cpcActType: appeal.cpcActType,
        cpcActNumber: appeal.cpcActNumber ?? "",
        cpcActDate: appeal.cpcActDate,
        cpcResult: appeal.cpcResult,
        sacAppealed: toBooleanState(appeal.sacAppealed),
        sacCaseNumber: appeal.sacCaseNumber ?? "",
        sacActType: appeal.sacActType,
        sacActNumber: appeal.sacActNumber ?? "",
        sacActDate: appeal.sacActDate,
        sacResult: appeal.sacResult,
    };
}

function toTextRows(values: readonly string[], prefix: string): TextRow[] {
    return values.map((value, index) => ({ key: `${prefix}-${index}`, value }));
}

export function createInitialFormState(
    answers: ProcedureBatchClosingReportAnswers,
): ClosingReportFormState {
    const dates = Object.fromEntries(
        allDateKeys.map((key) => [key, answers[key]]),
    ) as Record<DateFieldKey, Date | null>;
    const counts = Object.fromEntries(
        allCountKeys.map((key) => [key, toNumberState(answers[key])]),
    ) as Record<CountFieldKey, string>;

    return {
        ...dates,
        ...counts,
        concessionPaymentCriterion: toBooleanState(
            answers.concessionPaymentCriterion,
        ),
        concessionDurationCriterion: toBooleanState(
            answers.concessionDurationCriterion,
        ),
        hasAppeals: toBooleanState(answers.hasAppeals),
        wasSuspended: toBooleanState(answers.wasSuspended),
        concessionaireIsSme: toBooleanState(answers.concessionaireIsSme),
        hasTermExtensions: toBooleanState(answers.hasTermExtensions),
        otherProcedureDeadlines: answers.otherProcedureDeadlines ?? "",
        otherAwardCriteria: toTextRows(answers.otherAwardCriteria, "criterion"),
        rankedParticipants: answers.rankedParticipants.map(
            (participant, index) => ({
                key: `participant-${index}`,
                name: participant.name,
                registrationData: participant.registrationData,
                nationality:
                    participant.nationality === ""
                        ? null
                        : participant.nationality,
                participationForm: participant.participationForm,
            }),
        ),
        appeals: {
            [AppealSubject.OpeningDecision]: toAppealState(
                answers.openingDecisionAppeal,
            ),
            [AppealSubject.AwardDecision]: toAppealState(
                answers.awardDecisionAppeal,
            ),
            [AppealSubject.OtherAction]: toAppealState(
                answers.otherActionAppeal,
            ),
            [AppealSubject.CommissionDecision]: toAppealState(
                answers.commissionDecisionAppeal,
            ),
        },
        awardDecisionPreliminaryExecution:
            answers.awardDecisionPreliminaryExecution,
        suspensionGrounds: toTextRows(answers.suspensionGrounds, "suspension"),
        terminationDecisionPreliminaryExecution:
            answers.terminationDecisionPreliminaryExecution,
        concessionaireName: answers.concessionaireName ?? "",
        concessionaireEik: answers.concessionaireEik ?? "",
        concessionaireOtherRegistration:
            answers.concessionaireOtherRegistration ?? "",
        concessionaireNationality: answers.concessionaireNationality,
        concessionaireParticipationForm:
            answers.concessionaireParticipationForm,
        concessionDurationMonths: toNumberState(
            answers.concessionDurationMonths,
        ),
        termExtensionMonths: toNumberState(answers.termExtensionMonths),
        additionalInformation: answers.additionalInformation ?? "",
    };
}

function isFilledRow(row: TextRow): boolean {
    return row.value.trim() !== "";
}

// Blank rows are not submitted, so a row's field name is its index among the
// submitted rows — the index a server issue on it will carry.
export function toSubmittedRowIndexes(
    rows: readonly TextRow[],
): readonly (number | null)[] {
    let nextIndex = 0;
    return rows.map((row) => (isFilledRow(row) ? nextIndex++ : null));
}

function toRowValues(rows: readonly TextRow[]): string[] {
    return rows.filter(isFilledRow).map((row) => row.value.trim());
}

function toAppealInput(appeal: AppealState): ClosingReportAppealInput {
    const isAppealed = appeal.cpcStatus === CpcAppealStatus.Appealed;
    const hasCpcAct =
        isAppealed ||
        appeal.cpcStatus === CpcAppealStatus.AppealedWithoutProceedings;
    const sacAppealed = hasCpcAct ? fromBooleanState(appeal.sacAppealed) : null;

    return {
        cpcStatus: appeal.cpcStatus as CpcAppealStatus | null,
        cpcCaseNumber: isAppealed ? emptyToNull(appeal.cpcCaseNumber) : null,
        cpcActType: isAppealed
            ? (appeal.cpcActType as AppealActType | null)
            : null,
        cpcActNumber: hasCpcAct ? emptyToNull(appeal.cpcActNumber) : null,
        cpcActDate: hasCpcAct ? appeal.cpcActDate : null,
        cpcResult: isAppealed
            ? (appeal.cpcResult as CpcAppealResult | null)
            : null,
        sacAppealed,
        sacCaseNumber: sacAppealed ? emptyToNull(appeal.sacCaseNumber) : null,
        sacActType: sacAppealed
            ? (appeal.sacActType as AppealActType | null)
            : null,
        sacActNumber: sacAppealed ? emptyToNull(appeal.sacActNumber) : null,
        sacActDate: sacAppealed ? appeal.sacActDate : null,
        sacResult: sacAppealed
            ? (appeal.sacResult as SacAppealResult | null)
            : null,
    };
}

type ClosingReportAppealInput = NonNullable<
    SaveProcedureBatchClosingReportFormInput["openingDecisionAppeal"]
>;

// The answers as the save action takes them. An answer the report does not ask
// of this file — another procedure type's variant, an appeal point hidden by a
// "Не", a result section of a terminated procedure — is sent empty, so a
// changed answer never leaves a stale one behind.
export function buildClosingReportInput(
    procedureId: string,
    state: ClosingReportFormState,
    context: ClosingReportContext,
): SaveProcedureBatchClosingReportFormInput {
    const procedureType = resolveReportProcedureType(context);
    const isCompleted = context.outcome === ProcedureOutcome.Completed;
    const visibleDates = new Set(
        deadlineFieldsByProcedureType[procedureType].map((field) => field.key),
    );
    const visibleCounts = new Set(
        countFieldsByProcedureType[procedureType].map((field) => field.key),
    );
    const hasAppeals = state.hasAppeals === BOOLEAN_TRUE;
    const appealSubjects = new Set(getAppealSubjects(context));
    const wasSuspended = hasAppeals && state.wasSuspended === BOOLEAN_TRUE;
    const hasTermExtensions =
        isCompleted && state.hasTermExtensions === BOOLEAN_TRUE;
    const requiresConcessionaireDetails =
        isCompleted && context.requiresConcessionaireDetails;

    const appealInput = (subject: AppealSubject) =>
        hasAppeals && appealSubjects.has(subject)
            ? toAppealInput(state.appeals[subject])
            : null;

    return {
        procedureId,
        ...(Object.fromEntries(
            allDateKeys.map((key) => [
                key,
                visibleDates.has(key) ? state[key] : null,
            ]),
        ) as Record<DateFieldKey, Date | null>),
        ...(Object.fromEntries(
            allCountKeys.map((key) => [
                key,
                visibleCounts.has(key) ? parseDecimalInput(state[key]) : null,
            ]),
        ) as Record<CountFieldKey, number | null>),
        otherProcedureDeadlines:
            procedureType === ClosingReportProcedureType.SocialSpecific
                ? emptyToNull(state.otherProcedureDeadlines)
                : null,
        concessionPaymentCriterion: fromBooleanState(
            state.concessionPaymentCriterion,
        ),
        concessionDurationCriterion: fromBooleanState(
            state.concessionDurationCriterion,
        ),
        otherAwardCriteria: toRowValues(state.otherAwardCriteria),
        rankedParticipants: isCompleted
            ? state.rankedParticipants.map((row) => ({
                  name: row.name,
                  registrationData: row.registrationData,
                  nationality: row.nationality ?? "",
                  participationForm:
                      row.participationForm as ClosingReportParticipationForm | null,
              }))
            : [],
        hasAppeals: fromBooleanState(state.hasAppeals),
        openingDecisionAppeal: appealInput(AppealSubject.OpeningDecision),
        awardDecisionAppeal: appealInput(AppealSubject.AwardDecision),
        otherActionAppeal: appealInput(AppealSubject.OtherAction),
        commissionDecisionAppeal: appealInput(AppealSubject.CommissionDecision),
        awardDecisionPreliminaryExecution: hasAppeals
            ? (state.awardDecisionPreliminaryExecution as ClosingReportPreliminaryExecution | null)
            : null,
        wasSuspended: hasAppeals ? fromBooleanState(state.wasSuspended) : null,
        suspensionGrounds: wasSuspended
            ? toRowValues(state.suspensionGrounds)
            : [],
        terminationDecisionPreliminaryExecution:
            hasAppeals && !isCompleted
                ? (state.terminationDecisionPreliminaryExecution as ClosingReportPreliminaryExecution | null)
                : null,
        concessionaireName: requiresConcessionaireDetails
            ? emptyToNull(state.concessionaireName)
            : null,
        concessionaireEik: requiresConcessionaireDetails
            ? emptyToNull(state.concessionaireEik)
            : null,
        concessionaireOtherRegistration: requiresConcessionaireDetails
            ? emptyToNull(state.concessionaireOtherRegistration)
            : null,
        concessionaireNationality: requiresConcessionaireDetails
            ? state.concessionaireNationality
            : null,
        concessionaireParticipationForm: requiresConcessionaireDetails
            ? (state.concessionaireParticipationForm as ClosingReportParticipationForm | null)
            : null,
        concessionaireIsSme: isCompleted
            ? fromBooleanState(state.concessionaireIsSme)
            : null,
        concessionDurationMonths:
            isCompleted && context.requiresConcessionDuration
                ? parseDecimalInput(state.concessionDurationMonths)
                : null,
        hasTermExtensions: isCompleted
            ? fromBooleanState(state.hasTermExtensions)
            : null,
        termExtensionMonths: hasTermExtensions
            ? parseDecimalInput(state.termExtensionMonths)
            : null,
        additionalInformation: emptyToNull(state.additionalInformation),
    };
}
