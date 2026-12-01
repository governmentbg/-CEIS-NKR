// The decision, action or inaction of the concedent a complaint was brought
// against, as the four appeal points of the report (т. 3.2–3.5) name them.
export const AppealSubject = {
    OpeningDecision: "openingDecisionAppeal",
    AwardDecision: "awardDecisionAppeal",
    OtherAction: "otherActionAppeal",
    CommissionDecision: "commissionDecisionAppeal",
} as const;

export type AppealSubject = (typeof AppealSubject)[keyof typeof AppealSubject];

export const CpcAppealStatus = {
    Appealed: "APPEALED",
    AppealedWithoutProceedings: "APPEALED_WITHOUT_PROCEEDINGS",
    NotAppealed: "NOT_APPEALED",
} as const;

export type CpcAppealStatus =
    (typeof CpcAppealStatus)[keyof typeof CpcAppealStatus];

export const AppealActType = {
    Decision: "DECISION",
    Ruling: "RULING",
    Order: "ORDER",
} as const;

export type AppealActType = (typeof AppealActType)[keyof typeof AppealActType];

export const CpcAppealResult = {
    ComplaintRejected: "COMPLAINT_REJECTED",
    DecisionCancelled: "DECISION_CANCELLED",
    UnlawfulWithoutCancellation: "UNLAWFUL_WITHOUT_CANCELLATION",
    DecisionVoid: "DECISION_VOID",
    ProceedingsTerminated: "PROCEEDINGS_TERMINATED",
} as const;

export type CpcAppealResult =
    (typeof CpcAppealResult)[keyof typeof CpcAppealResult];

export const SacAppealResult = {
    ActCancelled: "ACT_CANCELLED",
    ActUpheld: "ACT_UPHELD",
    ComplaintNotExamined: "COMPLAINT_NOT_EXAMINED",
} as const;

export type SacAppealResult =
    (typeof SacAppealResult)[keyof typeof SacAppealResult];

// The КЗК and ВАС answers of one appeal point. The template asks the same
// questions of every point and differs only in which results it offers, so the
// shape is shared and the offered results are looked up per subject below.
export interface ClosingReportAppeal {
    readonly cpcStatus: CpcAppealStatus | null;
    readonly cpcCaseNumber: string | null;
    readonly cpcActType: AppealActType | null;
    readonly cpcActNumber: string | null;
    readonly cpcActDate: Date | null;
    readonly cpcResult: CpcAppealResult | null;
    readonly sacAppealed: boolean | null;
    readonly sacCaseNumber: string | null;
    readonly sacActType: AppealActType | null;
    readonly sacActNumber: string | null;
    readonly sacActDate: Date | null;
    readonly sacResult: SacAppealResult | null;
}

const cpcResultsBySubject: Readonly<
    Record<AppealSubject, readonly CpcAppealResult[]>
> = {
    [AppealSubject.OpeningDecision]: [
        CpcAppealResult.ComplaintRejected,
        CpcAppealResult.DecisionCancelled,
        CpcAppealResult.DecisionVoid,
        CpcAppealResult.ProceedingsTerminated,
    ],
    [AppealSubject.AwardDecision]: [
        CpcAppealResult.ComplaintRejected,
        CpcAppealResult.DecisionCancelled,
        CpcAppealResult.UnlawfulWithoutCancellation,
        CpcAppealResult.DecisionVoid,
        CpcAppealResult.ProceedingsTerminated,
    ],
    [AppealSubject.OtherAction]: [
        CpcAppealResult.ComplaintRejected,
        CpcAppealResult.DecisionCancelled,
        CpcAppealResult.DecisionVoid,
        CpcAppealResult.ProceedingsTerminated,
    ],
    [AppealSubject.CommissionDecision]: [
        CpcAppealResult.ComplaintRejected,
        CpcAppealResult.DecisionCancelled,
        CpcAppealResult.DecisionVoid,
        CpcAppealResult.ProceedingsTerminated,
    ],
};

// Only the appeal against another decision, action or inaction offers a full
// set of ВАС results; the other points offer just "оставена без разглеждане",
// which is optional there because a ВАС act on the merits needs no result
// beyond the act itself.
const sacResultsBySubject: Readonly<
    Record<AppealSubject, readonly SacAppealResult[]>
> = {
    [AppealSubject.OpeningDecision]: [SacAppealResult.ComplaintNotExamined],
    [AppealSubject.AwardDecision]: [SacAppealResult.ComplaintNotExamined],
    [AppealSubject.OtherAction]: [
        SacAppealResult.ActCancelled,
        SacAppealResult.ActUpheld,
        SacAppealResult.ComplaintNotExamined,
    ],
    [AppealSubject.CommissionDecision]: [SacAppealResult.ComplaintNotExamined],
};

export function getCpcAppealResults(
    subject: AppealSubject,
): readonly CpcAppealResult[] {
    return cpcResultsBySubject[subject];
}

export function getSacAppealResults(
    subject: AppealSubject,
): readonly SacAppealResult[] {
    return sacResultsBySubject[subject];
}

export function isSacResultRequired(subject: AppealSubject): boolean {
    return subject === AppealSubject.OtherAction;
}

export const emptyClosingReportAppeal: ClosingReportAppeal = {
    cpcStatus: null,
    cpcCaseNumber: null,
    cpcActType: null,
    cpcActNumber: null,
    cpcActDate: null,
    cpcResult: null,
    sacAppealed: null,
    sacCaseNumber: null,
    sacActType: null,
    sacActNumber: null,
    sacActDate: null,
    sacResult: null,
};
