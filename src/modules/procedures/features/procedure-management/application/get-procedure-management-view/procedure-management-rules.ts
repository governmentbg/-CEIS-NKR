import type { ConcessionaireSelectionDecisionStatus } from "../../../concessionaire-selection-decision";
import { ConcessionaireSelectionDecisionKind } from "../../../concessionaire-selection-decision";
import { selectEffectiveConcessionaireSelectionDecision } from "../../../concessionaire-selection-decision/domain/effective-concessionaire-selection-decision";
import {
    isAmendableProcedureStatus,
    isEndedProcedureStatus,
    isLiveProcedureStatus,
    isProcedureLifecycleActionExecutable,
    isPublishedProcedureStatus,
    ProcedureStatus,
} from "../../../procedure";
import type { TerminationDecisionStatus } from "../../../termination-decision";

export interface ProcedureManagementDecisionInput<TStatus> {
    readonly status: TStatus;
    readonly isSigned: boolean;
}

export interface ProcedureManagementTerminationDecisionInput
    extends ProcedureManagementDecisionInput<TerminationDecisionStatus> {
    readonly createsRepeatProcedure: boolean;
}

export interface ProcedureManagementSelectionDecisionInput
    extends ProcedureManagementDecisionInput<ConcessionaireSelectionDecisionStatus> {
    readonly id: string;
    readonly kind: ConcessionaireSelectionDecisionKind;
}

export interface ProcedureManagementAmendmentInput {
    readonly existingAmendmentId: string | null;
    readonly existingAmendmentIsPendingPublication: boolean;
}

export interface ProcedureManagementComplaintsInput {
    /** A complaint whose data entry is unfinished (DRAFT or FILLED). */
    readonly hasLiveComplaint: boolean;
}

export interface ProcedureManagementRulesInput {
    readonly status: ProcedureStatus;
    readonly isAmendment: boolean;
    readonly isAwaitingEnrichment: boolean;
    readonly submissionDeadline: Date | null;
    readonly now: Date;
    readonly amendment: ProcedureManagementAmendmentInput;
    readonly concessionaireSelectionDecisions: readonly ProcedureManagementSelectionDecisionInput[];
    readonly terminationDecision: ProcedureManagementTerminationDecisionInput | null;
    readonly complaints: ProcedureManagementComplaintsInput;
}

// A decision-driven card: the decision is missing, exists but is not signed
// yet (the status label tells the user how far along it is), or is signed and
// the status change it enables can be pressed.
export type ProcedureManagementDecisionState<TStatus> =
    | { readonly kind: "missing" }
    | { readonly kind: "unsigned"; readonly decisionStatus: TStatus }
    | { readonly kind: "signed" };

export type ProcedureManagementAmendmentState =
    | { readonly kind: "none" }
    | { readonly kind: "draft"; readonly amendmentId: string }
    | { readonly kind: "pendingPublication" };

export type ProcedureManagementCard =
    | {
          readonly kind: "complete";
          readonly decision: ProcedureManagementDecisionState<ConcessionaireSelectionDecisionStatus>;
          /** The effective decision's page, where an unsigned decision is finished. */
          readonly decisionId: string | null;
          /**
           * Whether completing now would close off the second-place route:
           * the award is signed and no second-place decision has been issued.
           */
          readonly showsSecondPlaceHint: boolean;
      }
    | { readonly kind: "secondPlaceSelection" }
    | {
          readonly kind: "terminate";
          readonly decision: ProcedureManagementDecisionState<TerminationDecisionStatus>;
          readonly createsRepeatProcedure: boolean;
      }
    | {
          readonly kind: "amendment";
          readonly amendment: ProcedureManagementAmendmentState;
      }
    | { readonly kind: "suspend" }
    | {
          readonly kind: "resume";
          /** What the resume will do about the amendment, so the dialog can say so. */
          readonly amendment: ProcedureManagementAmendmentState;
      };

export interface ProcedureManagementSubmissionDeadline {
    readonly date: Date;
    readonly hasPassed: boolean;
}

export interface ProcedureManagementView {
    readonly stage: ProcedureStatus;
    readonly isFinal: boolean;
    /** Set while the procedure is live: the published deadline, shown in the past or future tense. */
    readonly submissionDeadline: ProcedureManagementSubmissionDeadline | null;
    /** Executable cards first, then guidance; a fixed base order within each half. */
    readonly cards: readonly ProcedureManagementCard[];
    /** Set while a migrated procedure awaits enrichment: every card is shown, its controls locked. */
    readonly isAwaitingEnrichment: boolean;
    readonly showsLiveComplaintWarning: boolean;
    /** Whether a status-changing button is pressable right now; the menu pencil reads the same answer. */
    readonly hasExecutableAction: boolean;
}

// An executable card carries a control that does something to the procedure:
// the terminate and complete buttons on a signed decision, the suspend and
// resume buttons, and the button that starts an amendment. Everything else points at the place where the
// prerequisite is prepared.
export function isExecutableProcedureManagementCard(
    card: ProcedureManagementCard,
): boolean {
    switch (card.kind) {
        case "complete":
        case "terminate":
            return card.decision.kind === "signed";
        case "amendment":
            return card.amendment.kind === "none";
        case "suspend":
        case "resume":
            return true;
        case "secondPlaceSelection":
            return false;
    }
}

// "The award" always means the decision that determines the concessionaire:
// the second-place one once it is signed, otherwise the first-ranked one. A
// second-place decision still in preparation does not unseat the signed award.
function resolveEffectiveSelectionDecision(
    input: ProcedureManagementRulesInput,
): ProcedureManagementSelectionDecisionInput | null {
    return selectEffectiveConcessionaireSelectionDecision(
        input.concessionaireSelectionDecisions,
    );
}

function decisionState<TStatus>(
    decision: ProcedureManagementDecisionInput<TStatus> | null,
): ProcedureManagementDecisionState<TStatus> {
    if (decision === null) {
        return { kind: "missing" };
    }

    return decision.isSigned
        ? { kind: "signed" }
        : { kind: "unsigned", decisionStatus: decision.status };
}

function amendmentState(
    amendment: ProcedureManagementAmendmentInput,
): ProcedureManagementAmendmentState {
    if (amendment.existingAmendmentId === null) {
        return { kind: "none" };
    }

    return amendment.existingAmendmentIsPendingPublication
        ? { kind: "pendingPublication" }
        : { kind: "draft", amendmentId: amendment.existingAmendmentId };
}

function buildCards(
    input: ProcedureManagementRulesInput,
): readonly ProcedureManagementCard[] {
    if (
        input.isAmendment ||
        !isPublishedProcedureStatus(input.status) ||
        isEndedProcedureStatus(input.status)
    ) {
        return [];
    }

    const effectiveSelectionDecision = resolveEffectiveSelectionDecision(input);
    const firstRankedIsSigned = input.concessionaireSelectionDecisions.some(
        (decision) =>
            decision.kind === ConcessionaireSelectionDecisionKind.FirstRanked &&
            decision.isSigned,
    );
    const hasSecondRanked = input.concessionaireSelectionDecisions.some(
        (decision) =>
            decision.kind === ConcessionaireSelectionDecisionKind.SecondRanked,
    );

    return [
        ...(input.status === ProcedureStatus.Open
            ? [
                  {
                      kind: "complete" as const,
                      decision: decisionState(effectiveSelectionDecision),
                      decisionId: effectiveSelectionDecision?.id ?? null,
                      showsSecondPlaceHint:
                          firstRankedIsSigned && !hasSecondRanked,
                  },
              ]
            : []),
        ...(input.status === ProcedureStatus.Open &&
        firstRankedIsSigned &&
        !hasSecondRanked
            ? [{ kind: "secondPlaceSelection" as const }]
            : []),
        ...(isLiveProcedureStatus(input.status)
            ? [
                  {
                      kind: "terminate" as const,
                      decision: decisionState(input.terminationDecision),
                      createsRepeatProcedure:
                          input.terminationDecision?.createsRepeatProcedure ??
                          false,
                  },
              ]
            : []),
        ...(input.status === ProcedureStatus.Open
            ? [{ kind: "suspend" as const }]
            : []),
        ...(input.status === ProcedureStatus.Suspended
            ? [
                  {
                      kind: "resume" as const,
                      amendment: amendmentState(input.amendment),
                  },
              ]
            : []),
        ...(isAmendableProcedureStatus(input.status)
            ? [
                  {
                      kind: "amendment" as const,
                      amendment: amendmentState(input.amendment),
                  },
              ]
            : []),
    ];
}

export function resolveProcedureManagementView(
    input: ProcedureManagementRulesInput,
): ProcedureManagementView {
    const isFinal = isEndedProcedureStatus(input.status);
    const cards = buildCards(input);

    return {
        stage: input.status,
        isFinal,
        submissionDeadline:
            isLiveProcedureStatus(input.status) &&
            input.submissionDeadline !== null
                ? {
                      date: input.submissionDeadline,
                      hasPassed: input.submissionDeadline <= input.now,
                  }
                : null,
        cards: [
            ...cards.filter(isExecutableProcedureManagementCard),
            ...cards.filter(
                (card) => !isExecutableProcedureManagementCard(card),
            ),
        ],
        isAwaitingEnrichment: input.isAwaitingEnrichment,
        showsLiveComplaintWarning: isFinal && input.complaints.hasLiveComplaint,
        hasExecutableAction: isProcedureLifecycleActionExecutable({
            status: input.status,
            isAmendment: input.isAmendment,
            isAwaitingEnrichment: input.isAwaitingEnrichment,
        }),
    };
}
