import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    failure,
    failureKind,
    type Result,
    success,
    type ValidationIssue,
} from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import { validation } from "@/building-blocks/domain/validation";
import { createValidationIssue } from "@/building-blocks/domain/validation/validation-issue";
import {
    AppealSubject,
    type ClosingReportAppeal,
    CpcAppealStatus,
    getCpcAppealResults,
    getSacAppealResults,
    isSacResultRequired,
} from "./closing-report-appeal";
import {
    type ClosingReportContext,
    type ClosingReportParticipationForm,
    type ClosingReportPreliminaryExecution,
    ClosingReportProcedureType,
    hasCommissionDecisionAppeal,
    ProcedureBatchClosingReportStatus,
    ProcedureOutcome,
    resolveReportProcedureType,
} from "./closing-report-options";

export const closingReportShortTextMaxLength = StringType.Text500;
export const closingReportLongTextMaxLength = StringType.Text4000;
export const closingReportAdditionalInformationMaxLength = StringType.Text8000;
export const closingReportMaxCount = 100_000;
export const closingReportMaxMonths = 1200;
export const closingReportMaxRows = 100;

export interface ClosingReportRankedParticipant {
    readonly name: string;
    readonly registrationData: string;
    readonly nationality: string;
    readonly participationForm: ClosingReportParticipationForm | null;
}

// The answers the officer enters. Everything the template loads by itself —
// the concedent, the concession, the decisions and their numbers — is read from
// its own source when the report is shown or rendered, never copied here.
export interface ProcedureBatchClosingReportAnswers {
    readonly applicationsAndOffersDeadline: Date | null;
    readonly applicationsDeadline: Date | null;
    readonly preliminaryOffersDeadline: Date | null;
    readonly applicationsAndPreliminaryOffersDeadline: Date | null;
    readonly finalOffersDeadline: Date | null;
    readonly otherProcedureDeadlines: string | null;
    readonly concessionPaymentCriterion: boolean | null;
    readonly concessionDurationCriterion: boolean | null;
    readonly otherAwardCriteria: readonly string[];
    readonly applicationsAndOffersCount: number | null;
    readonly smeParticipantsCount: number | null;
    readonly excludedArt99Count: number | null;
    readonly notEvaluatedArt102Count: number | null;
    readonly applicantsCount: number | null;
    readonly excludedArt106Count: number | null;
    readonly preliminaryOffersCount: number | null;
    readonly excludedArt109Count: number | null;
    readonly applicationsAndPreliminaryOffersCount: number | null;
    readonly excludedArt112Count: number | null;
    readonly finalOffersCount: number | null;
    readonly excludedParticipantsCount: number | null;
    readonly rankedParticipants: readonly ClosingReportRankedParticipant[];
    readonly hasAppeals: boolean | null;
    readonly openingDecisionAppeal: ClosingReportAppeal | null;
    readonly awardDecisionAppeal: ClosingReportAppeal | null;
    readonly otherActionAppeal: ClosingReportAppeal | null;
    readonly commissionDecisionAppeal: ClosingReportAppeal | null;
    readonly awardDecisionPreliminaryExecution: ClosingReportPreliminaryExecution | null;
    readonly wasSuspended: boolean | null;
    readonly suspensionGrounds: readonly string[];
    readonly terminationDecisionPreliminaryExecution: ClosingReportPreliminaryExecution | null;
    readonly concessionaireName: string | null;
    readonly concessionaireEik: string | null;
    readonly concessionaireOtherRegistration: string | null;
    readonly concessionaireNationality: string | null;
    readonly concessionaireParticipationForm: ClosingReportParticipationForm | null;
    readonly concessionaireIsSme: boolean | null;
    readonly concessionDurationMonths: number | null;
    readonly hasTermExtensions: boolean | null;
    readonly termExtensionMonths: number | null;
    readonly additionalInformation: string | null;
}

export interface ProcedureBatchClosingReportProps
    extends IAuditedEntity,
        ProcedureBatchClosingReportAnswers {
    readonly id: string;
    readonly batchId: string;
    readonly status: ProcedureBatchClosingReportStatus;
}

export interface CreateProcedureBatchClosingReportInput {
    readonly batchId: string;
    readonly answers: ProcedureBatchClosingReportAnswers;
}

type AnswerKey = keyof ProcedureBatchClosingReportAnswers;

const shortTextKeys = [
    "concessionaireName",
    "concessionaireEik",
    "concessionaireOtherRegistration",
    "concessionaireNationality",
] as const satisfies readonly AnswerKey[];

const countKeys = [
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
] as const satisfies readonly AnswerKey[];

const monthKeys = [
    "concessionDurationMonths",
    "termExtensionMonths",
] as const satisfies readonly AnswerKey[];

const appealSubjects = Object.values(AppealSubject);

const requiredDeadlinesByProcedureType: Readonly<
    Record<ClosingReportProcedureType, readonly AnswerKey[]>
> = {
    [ClosingReportProcedureType.Open]: ["applicationsAndOffersDeadline"],
    [ClosingReportProcedureType.CompetitiveNegotiation]: [
        "applicationsDeadline",
        "preliminaryOffersDeadline",
        "finalOffersDeadline",
    ],
    [ClosingReportProcedureType.CompetitiveDialogue]: [
        "applicationsAndPreliminaryOffersDeadline",
        "finalOffersDeadline",
    ],
    [ClosingReportProcedureType.SocialSpecific]: ["otherProcedureDeadlines"],
};

const requiredCountsByProcedureType: Readonly<
    Record<ClosingReportProcedureType, readonly AnswerKey[]>
> = {
    [ClosingReportProcedureType.Open]: [
        "applicationsAndOffersCount",
        "smeParticipantsCount",
        "excludedArt99Count",
        "notEvaluatedArt102Count",
    ],
    [ClosingReportProcedureType.CompetitiveNegotiation]: [
        "applicantsCount",
        "excludedArt106Count",
        "preliminaryOffersCount",
        "excludedArt109Count",
        "finalOffersCount",
    ],
    [ClosingReportProcedureType.CompetitiveDialogue]: [
        "applicationsAndPreliminaryOffersCount",
        "excludedArt112Count",
        "finalOffersCount",
    ],
    [ClosingReportProcedureType.SocialSpecific]: [
        "finalOffersCount",
        "excludedParticipantsCount",
    ],
};

// The report on the conducted procedure (чл. 192, ал. 2, т. 11 ЗК) of one
// registry file. It is a draft the officer saves as often as needed — a save
// checks only the shape of each answer — and it is submitted once, when the
// file closes, which is when every applicable answer must be given. A submitted
// report is the content of the file's closing document and is never edited.
export class ProcedureBatchClosingReport extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _batchId: string;
    private _status: ProcedureBatchClosingReportStatus;
    private _answers: ProcedureBatchClosingReportAnswers;

    public constructor(props: ProcedureBatchClosingReportProps) {
        super(props);
        this._id = props.id;
        this._batchId = props.batchId;
        this._status = props.status;
        this._answers = pickAnswers(props);
    }

    public get id(): string {
        return this._id;
    }

    public get batchId(): string {
        return this._batchId;
    }

    public get status(): ProcedureBatchClosingReportStatus {
        return this._status;
    }

    public get isSubmitted(): boolean {
        return this._status === ProcedureBatchClosingReportStatus.Submitted;
    }

    public get answers(): ProcedureBatchClosingReportAnswers {
        return this._answers;
    }

    public static create(
        input: CreateProcedureBatchClosingReportInput,
    ): Result<{ report: ProcedureBatchClosingReport }> {
        const formatResult = validateAnswerFormats(input.answers);
        if (!formatResult.isSuccess) {
            return formatResult;
        }

        const report = new ProcedureBatchClosingReport({
            id: createUuid(),
            batchId: input.batchId,
            status: ProcedureBatchClosingReportStatus.Draft,
            ...input.answers,
        });

        return success({ report });
    }

    public updateAnswers(answers: ProcedureBatchClosingReportAnswers): Result {
        const draftResult = this.ensureDraft();
        if (!draftResult.isSuccess) {
            return draftResult;
        }

        const formatResult = validateAnswerFormats(answers);
        if (!formatResult.isSuccess) {
            return formatResult;
        }

        this._answers = pickAnswers(answers);

        return success();
    }

    // Every answer the template asks of this file, given how its latest
    // procedure ended and of which type it was. The issues carry the answer's
    // path, so the form can point at each one.
    public validateCompleteness(context: ClosingReportContext): Result {
        const issues = collectCompletenessIssues(this._answers, context);
        if (issues.length > 0) {
            return failure({
                kind: failureKind.validation,
                messageKeyword:
                    keywords.procedures.errors.closingReportIncomplete,
                issues,
            });
        }

        return success();
    }

    public submit(context: ClosingReportContext): Result {
        const draftResult = this.ensureDraft();
        if (!draftResult.isSuccess) {
            return draftResult;
        }

        const completenessResult = this.validateCompleteness(context);
        if (!completenessResult.isSuccess) {
            return completenessResult;
        }

        this._status = ProcedureBatchClosingReportStatus.Submitted;

        return success();
    }

    private ensureDraft(): Result {
        if (this.isSubmitted) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.closingReportSubmitted,
            });
        }

        return success();
    }
}

function pickAnswers(
    source: ProcedureBatchClosingReportAnswers,
): ProcedureBatchClosingReportAnswers {
    return {
        applicationsAndOffersDeadline: source.applicationsAndOffersDeadline,
        applicationsDeadline: source.applicationsDeadline,
        preliminaryOffersDeadline: source.preliminaryOffersDeadline,
        applicationsAndPreliminaryOffersDeadline:
            source.applicationsAndPreliminaryOffersDeadline,
        finalOffersDeadline: source.finalOffersDeadline,
        otherProcedureDeadlines: source.otherProcedureDeadlines,
        concessionPaymentCriterion: source.concessionPaymentCriterion,
        concessionDurationCriterion: source.concessionDurationCriterion,
        otherAwardCriteria: [...source.otherAwardCriteria],
        applicationsAndOffersCount: source.applicationsAndOffersCount,
        smeParticipantsCount: source.smeParticipantsCount,
        excludedArt99Count: source.excludedArt99Count,
        notEvaluatedArt102Count: source.notEvaluatedArt102Count,
        applicantsCount: source.applicantsCount,
        excludedArt106Count: source.excludedArt106Count,
        preliminaryOffersCount: source.preliminaryOffersCount,
        excludedArt109Count: source.excludedArt109Count,
        applicationsAndPreliminaryOffersCount:
            source.applicationsAndPreliminaryOffersCount,
        excludedArt112Count: source.excludedArt112Count,
        finalOffersCount: source.finalOffersCount,
        excludedParticipantsCount: source.excludedParticipantsCount,
        rankedParticipants: source.rankedParticipants.map((participant) => ({
            ...participant,
        })),
        hasAppeals: source.hasAppeals,
        openingDecisionAppeal: copyAppeal(source.openingDecisionAppeal),
        awardDecisionAppeal: copyAppeal(source.awardDecisionAppeal),
        otherActionAppeal: copyAppeal(source.otherActionAppeal),
        commissionDecisionAppeal: copyAppeal(source.commissionDecisionAppeal),
        awardDecisionPreliminaryExecution:
            source.awardDecisionPreliminaryExecution,
        wasSuspended: source.wasSuspended,
        suspensionGrounds: [...source.suspensionGrounds],
        terminationDecisionPreliminaryExecution:
            source.terminationDecisionPreliminaryExecution,
        concessionaireName: source.concessionaireName,
        concessionaireEik: source.concessionaireEik,
        concessionaireOtherRegistration: source.concessionaireOtherRegistration,
        concessionaireNationality: source.concessionaireNationality,
        concessionaireParticipationForm: source.concessionaireParticipationForm,
        concessionaireIsSme: source.concessionaireIsSme,
        concessionDurationMonths: source.concessionDurationMonths,
        hasTermExtensions: source.hasTermExtensions,
        termExtensionMonths: source.termExtensionMonths,
        additionalInformation: source.additionalInformation,
    };
}

function copyAppeal(
    appeal: ClosingReportAppeal | null,
): ClosingReportAppeal | null {
    return appeal === null ? null : { ...appeal };
}

function validateAnswerFormats(
    answers: ProcedureBatchClosingReportAnswers,
): Result {
    const issues: ValidationIssue[] = [
        ...validation.validateMaxLength({
            path: ["otherProcedureDeadlines"],
            value: answers.otherProcedureDeadlines,
            maxLength: closingReportLongTextMaxLength,
        }),
        ...validation.validateMaxLength({
            path: ["additionalInformation"],
            value: answers.additionalInformation,
            maxLength: closingReportAdditionalInformationMaxLength,
        }),
        ...shortTextKeys.flatMap((key) =>
            validation.validateMaxLength({
                path: [key],
                value: answers[key],
                maxLength: closingReportShortTextMaxLength,
            }),
        ),
        ...countKeys.flatMap((key) =>
            validation.validateNumber({
                path: [key],
                value: answers[key],
                min: 0,
                max: closingReportMaxCount,
                isRequired: false,
            }),
        ),
        ...monthKeys.flatMap((key) =>
            validation.validateNumber({
                path: [key],
                value: answers[key],
                min: 1,
                max: closingReportMaxMonths,
                isRequired: false,
            }),
        ),
        ...validateTextRows(
            "otherAwardCriteria",
            answers.otherAwardCriteria,
            closingReportLongTextMaxLength,
        ),
        ...validateTextRows(
            "suspensionGrounds",
            answers.suspensionGrounds,
            closingReportLongTextMaxLength,
        ),
        ...validateRankedParticipantFormats(answers.rankedParticipants),
        ...appealSubjects.flatMap((subject) =>
            validateAppealFormats(subject, answers[subject]),
        ),
    ];

    return toValidationResult(issues);
}

function validateTextRows(
    key: AnswerKey,
    rows: readonly string[],
    maxLength: number,
): ValidationIssue[] {
    if (rows.length > closingReportMaxRows) {
        return [createValidationIssue([key], validation.keywords.maxCount)];
    }

    return rows.flatMap((row, index) =>
        validation.validateRequiredText({
            path: [key, index],
            value: row,
            maxLength,
        }),
    );
}

function validateRankedParticipantFormats(
    participants: readonly ClosingReportRankedParticipant[],
): ValidationIssue[] {
    if (participants.length > closingReportMaxRows) {
        return [
            createValidationIssue(
                ["rankedParticipants"],
                validation.keywords.maxCount,
            ),
        ];
    }

    return participants.flatMap((participant, index) =>
        (["name", "registrationData", "nationality"] as const).flatMap(
            (field) =>
                validation.validateMaxLength({
                    path: ["rankedParticipants", index, field],
                    value: participant[field],
                    maxLength: closingReportShortTextMaxLength,
                }),
        ),
    );
}

function validateAppealFormats(
    subject: AppealSubject,
    appeal: ClosingReportAppeal | null,
): ValidationIssue[] {
    if (appeal === null) {
        return [];
    }

    const textIssues = (
        [
            "cpcCaseNumber",
            "cpcActNumber",
            "sacCaseNumber",
            "sacActNumber",
        ] as const
    ).flatMap((field) =>
        validation.validateMaxLength({
            path: [subject, field],
            value: appeal[field],
            maxLength: closingReportShortTextMaxLength,
        }),
    );

    const resultIssues: ValidationIssue[] = [];
    if (
        appeal.cpcResult !== null &&
        !getCpcAppealResults(subject).includes(appeal.cpcResult)
    ) {
        resultIssues.push(
            createValidationIssue(
                [subject, "cpcResult"],
                validation.keywords.invalid,
            ),
        );
    }
    if (
        appeal.sacResult !== null &&
        !getSacAppealResults(subject).includes(appeal.sacResult)
    ) {
        resultIssues.push(
            createValidationIssue(
                [subject, "sacResult"],
                validation.keywords.invalid,
            ),
        );
    }

    return [...textIssues, ...resultIssues];
}

function collectCompletenessIssues(
    answers: ProcedureBatchClosingReportAnswers,
    context: ClosingReportContext,
): ValidationIssue[] {
    const procedureType = resolveReportProcedureType(context);
    const isCompleted = context.outcome === ProcedureOutcome.Completed;

    return [
        ...requireAnswers(
            answers,
            requiredDeadlinesByProcedureType[procedureType],
        ),
        ...requireAnswers(answers, [
            "concessionPaymentCriterion",
            "concessionDurationCriterion",
        ]),
        ...requireAnswers(
            answers,
            requiredCountsByProcedureType[procedureType],
        ),
        ...(isCompleted
            ? requireRankedParticipants(answers.rankedParticipants)
            : []),
        ...requireAppealAnswers(answers, context),
        ...(isCompleted ? requireResultAnswers(answers, context) : []),
    ];
}

function requireRankedParticipants(
    participants: readonly ClosingReportRankedParticipant[],
): ValidationIssue[] {
    if (participants.length === 0) {
        return [requiredIssue(["rankedParticipants"])];
    }

    return participants.flatMap((participant, index) => [
        ...(["name", "registrationData", "nationality"] as const)
            .filter((field) => isBlank(participant[field]))
            .map((field) =>
                requiredIssue(["rankedParticipants", index, field]),
            ),
        ...(participant.participationForm === null
            ? [
                  requiredIssue([
                      "rankedParticipants",
                      index,
                      "participationForm",
                  ]),
              ]
            : []),
    ]);
}

function requireAppealAnswers(
    answers: ProcedureBatchClosingReportAnswers,
    context: ClosingReportContext,
): ValidationIssue[] {
    if (answers.hasAppeals === null) {
        return [requiredIssue(["hasAppeals"])];
    }

    if (!answers.hasAppeals) {
        return [];
    }

    const subjects = appealSubjects.filter(
        (subject) =>
            subject !== AppealSubject.CommissionDecision ||
            hasCommissionDecisionAppeal(context),
    );

    return [
        ...subjects.flatMap((subject) =>
            requireAppeal(subject, answers[subject]),
        ),
        ...requireAnswers(answers, [
            "awardDecisionPreliminaryExecution",
            "wasSuspended",
        ]),
        ...(answers.wasSuspended === true &&
        answers.suspensionGrounds.length === 0
            ? [requiredIssue(["suspensionGrounds"])]
            : []),
        ...(context.outcome === ProcedureOutcome.Terminated
            ? requireAnswers(answers, [
                  "terminationDecisionPreliminaryExecution",
              ])
            : []),
    ];
}

function requireAppeal(
    subject: AppealSubject,
    appeal: ClosingReportAppeal | null,
): ValidationIssue[] {
    if (appeal?.cpcStatus == null) {
        return [requiredIssue([subject, "cpcStatus"])];
    }

    if (appeal.cpcStatus === CpcAppealStatus.NotAppealed) {
        return [];
    }

    const cpcFields: readonly (keyof ClosingReportAppeal)[] =
        appeal.cpcStatus === CpcAppealStatus.Appealed
            ? [
                  "cpcCaseNumber",
                  "cpcActType",
                  "cpcActNumber",
                  "cpcActDate",
                  "cpcResult",
              ]
            : ["cpcActNumber", "cpcActDate"];

    const sacFields: readonly (keyof ClosingReportAppeal)[] = appeal.sacAppealed
        ? [
              "sacCaseNumber",
              "sacActType",
              "sacActNumber",
              "sacActDate",
              ...(isSacResultRequired(subject) ? (["sacResult"] as const) : []),
          ]
        : ["sacAppealed"];

    return [...cpcFields, ...sacFields]
        .filter((field) => isMissing(appeal[field]))
        .map((field) => requiredIssue([subject, field]));
}

function requireResultAnswers(
    answers: ProcedureBatchClosingReportAnswers,
    context: ClosingReportContext,
): ValidationIssue[] {
    return [
        ...(context.requiresConcessionaireDetails
            ? requireAnswers(answers, [
                  "concessionaireName",
                  "concessionaireNationality",
                  "concessionaireParticipationForm",
              ])
            : []),
        ...requireAnswers(answers, ["concessionaireIsSme"]),
        ...(context.requiresConcessionDuration
            ? requireAnswers(answers, ["concessionDurationMonths"])
            : []),
        ...requireAnswers(answers, ["hasTermExtensions"]),
        ...(answers.hasTermExtensions === true
            ? requireAnswers(answers, ["termExtensionMonths"])
            : []),
    ];
}

function requireAnswers(
    answers: ProcedureBatchClosingReportAnswers,
    keys: readonly AnswerKey[],
): ValidationIssue[] {
    return keys
        .filter((key) => isMissing(answers[key]))
        .map((key) => requiredIssue([key]));
}

function isMissing(value: unknown): boolean {
    return value === null || (typeof value === "string" && isBlank(value));
}

function isBlank(value: string): boolean {
    return value.trim() === "";
}

function requiredIssue(path: ValidationIssue["path"]): ValidationIssue {
    return createValidationIssue(path, validation.keywords.required);
}

function toValidationResult(issues: readonly ValidationIssue[]): Result {
    const [firstIssue] = issues;
    if (firstIssue) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: firstIssue.messageKeyword,
            issues,
        });
    }

    return success();
}

export const emptyClosingReportAnswers: ProcedureBatchClosingReportAnswers = {
    applicationsAndOffersDeadline: null,
    applicationsDeadline: null,
    preliminaryOffersDeadline: null,
    applicationsAndPreliminaryOffersDeadline: null,
    finalOffersDeadline: null,
    otherProcedureDeadlines: null,
    concessionPaymentCriterion: null,
    concessionDurationCriterion: null,
    otherAwardCriteria: [],
    applicationsAndOffersCount: null,
    smeParticipantsCount: null,
    excludedArt99Count: null,
    notEvaluatedArt102Count: null,
    applicantsCount: null,
    excludedArt106Count: null,
    preliminaryOffersCount: null,
    excludedArt109Count: null,
    applicationsAndPreliminaryOffersCount: null,
    excludedArt112Count: null,
    finalOffersCount: null,
    excludedParticipantsCount: null,
    rankedParticipants: [],
    hasAppeals: null,
    openingDecisionAppeal: null,
    awardDecisionAppeal: null,
    otherActionAppeal: null,
    commissionDecisionAppeal: null,
    awardDecisionPreliminaryExecution: null,
    wasSuspended: null,
    suspensionGrounds: [],
    terminationDecisionPreliminaryExecution: null,
    concessionaireName: null,
    concessionaireEik: null,
    concessionaireOtherRegistration: null,
    concessionaireNationality: null,
    concessionaireParticipationForm: null,
    concessionaireIsSme: null,
    concessionDurationMonths: null,
    hasTermExtensions: null,
    termExtensionMonths: null,
    additionalInformation: null,
};
