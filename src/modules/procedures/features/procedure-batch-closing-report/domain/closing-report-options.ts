export const ProcedureBatchClosingReportStatus = {
    Draft: "DRAFT",
    Submitted: "SUBMITTED",
} as const;

export type ProcedureBatchClosingReportStatus =
    (typeof ProcedureBatchClosingReportStatus)[keyof typeof ProcedureBatchClosingReportStatus];

export const ClosingReportParticipationForm = {
    Independent: "INDEPENDENT",
    Association: "ASSOCIATION",
} as const;

export type ClosingReportParticipationForm =
    (typeof ClosingReportParticipationForm)[keyof typeof ClosingReportParticipationForm];

export const ClosingReportPreliminaryExecution = {
    Allowed: "ALLOWED",
    NotAllowed: "NOT_ALLOWED",
    NotRequested: "NOT_REQUESTED",
} as const;

export type ClosingReportPreliminaryExecution =
    (typeof ClosingReportPreliminaryExecution)[keyof typeof ClosingReportPreliminaryExecution];

export const ProcedureOutcome = {
    Completed: "COMPLETED",
    Terminated: "TERMINATED",
} as const;

export type ProcedureOutcome =
    (typeof ProcedureOutcome)[keyof typeof ProcedureOutcome];

// The procedure types the template varies its deadlines (т. 2.3) and
// participant counts (т. 2.5) by. The values are the procedure's own, so a
// procedure's type is assignable here without a lookup.
export const ClosingReportProcedureType = {
    Open: "OPEN",
    CompetitiveNegotiation: "COMPETITIVE_NEGOTIATION",
    CompetitiveDialogue: "COMPETITIVE_DIALOGUE",
    SocialSpecific: "SOCIAL_SPECIFIC",
} as const;

export type ClosingReportProcedureType =
    (typeof ClosingReportProcedureType)[keyof typeof ClosingReportProcedureType];

// What the report's applicable questions depend on, read from the latest
// procedure of the file and its decisions. A procedure carried over without a
// type is reported through the template's generic variant, the one for a
// procedure under чл. 52, ал. 3 ЗК, which asks only for free-text deadlines
// and two counts.
export interface ClosingReportContext {
    readonly outcome: ProcedureOutcome;
    readonly procedureType: ClosingReportProcedureType | null;
    /** The contract is signed with a project or public-private company, whose details the award decision does not hold. */
    readonly requiresConcessionaireDetails: boolean;
    /** The offer could change the maximum term, so the term set in the procedure is entered by hand. */
    readonly requiresConcessionDuration: boolean;
}

export function resolveReportProcedureType(
    context: Pick<ClosingReportContext, "procedureType">,
): ClosingReportProcedureType {
    return context.procedureType ?? ClosingReportProcedureType.SocialSpecific;
}

export function hasCommissionDecisionAppeal(
    context: Pick<ClosingReportContext, "procedureType">,
): boolean {
    const procedureType = resolveReportProcedureType(context);

    return (
        procedureType === ClosingReportProcedureType.CompetitiveNegotiation ||
        procedureType === ClosingReportProcedureType.CompetitiveDialogue
    );
}
