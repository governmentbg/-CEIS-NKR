import { ConcessionStatus } from "../../../concession";

export interface ConcessionManagementAmendmentInput {
    readonly existingAmendmentId: string | null;
    readonly existingAmendmentIsPendingPublication: boolean;
}

export interface ConcessionManagementRulesInput {
    readonly status: ConcessionStatus;
    readonly isAmendment: boolean;
    readonly isAwaitingEnrichment: boolean;
    readonly terminatedOn: Date | null;
    readonly amendment: ConcessionManagementAmendmentInput;
    readonly hasTerminationDocument: boolean;
}

// The terminate card in the order the Server Action refuses: an unapplied
// amendment blocks it whatever documents exist, then the document gate, then the
// button. The amendment's id is carried so the card can point at it, unless it
// is pending publication and apply-back may delete it at any moment.
export type ConcessionManagementTerminateState =
    | {
          readonly kind: "blockedByAmendment";
          readonly amendmentId: string;
          readonly isPendingPublication: boolean;
      }
    | { readonly kind: "missingDocument" }
    | { readonly kind: "ready" };

export type ConcessionManagementAmendmentState =
    | { readonly kind: "none" }
    | { readonly kind: "draft"; readonly amendmentId: string }
    | { readonly kind: "pendingPublication" };

export type ConcessionManagementCard =
    | {
          readonly kind: "terminate";
          readonly state: ConcessionManagementTerminateState;
      }
    | {
          readonly kind: "amendment";
          readonly state: ConcessionManagementAmendmentState;
      };

export interface ConcessionManagementView {
    readonly stage: ConcessionStatus;
    readonly isFinal: boolean;
    /** Set only once terminated: the day the concession ended. */
    readonly terminatedOn: Date | null;
    /** Executable cards first, then guidance; a fixed base order within each half. */
    readonly cards: readonly ConcessionManagementCard[];
    /** Set while a migrated concession awaits enrichment: every card is shown, its controls locked. */
    readonly isAwaitingEnrichment: boolean;
}

// An executable card carries a control that does something to the concession:
// the terminate button once its gate is met, and the button that starts an
// amendment. Everything else points at the place where the prerequisite is
// prepared, or shows the disabled control the header bar shows for that state.
export function isExecutableConcessionManagementCard(
    card: ConcessionManagementCard,
): boolean {
    switch (card.kind) {
        case "terminate":
            return card.state.kind === "ready";
        case "amendment":
            return card.state.kind === "none";
    }
}

function terminateState(
    input: ConcessionManagementRulesInput,
): ConcessionManagementTerminateState {
    if (input.amendment.existingAmendmentId !== null) {
        return {
            kind: "blockedByAmendment",
            amendmentId: input.amendment.existingAmendmentId,
            isPendingPublication:
                input.amendment.existingAmendmentIsPendingPublication,
        };
    }

    return input.hasTerminationDocument
        ? { kind: "ready" }
        : { kind: "missingDocument" };
}

function amendmentState(
    amendment: ConcessionManagementAmendmentInput,
): ConcessionManagementAmendmentState {
    if (amendment.existingAmendmentId === null) {
        return { kind: "none" };
    }

    return amendment.existingAmendmentIsPendingPublication
        ? { kind: "pendingPublication" }
        : { kind: "draft", amendmentId: amendment.existingAmendmentId };
}

// Cards exist only for a concession in force that is not itself an amendment:
// nothing can be pressed before publication, an amendment has no lifecycle of
// its own, and a terminated concession is final.
function buildCards(
    input: ConcessionManagementRulesInput,
): readonly ConcessionManagementCard[] {
    if (input.isAmendment || input.status !== ConcessionStatus.Open) {
        return [];
    }

    return [
        { kind: "terminate", state: terminateState(input) },
        { kind: "amendment", state: amendmentState(input.amendment) },
    ];
}

export function resolveConcessionManagementView(
    input: ConcessionManagementRulesInput,
): ConcessionManagementView {
    const isFinal = input.status === ConcessionStatus.Terminated;
    const cards = buildCards(input);

    return {
        stage: input.status,
        isFinal,
        terminatedOn: isFinal ? input.terminatedOn : null,
        cards: [
            ...cards.filter(isExecutableConcessionManagementCard),
            ...cards.filter(
                (card) => !isExecutableConcessionManagementCard(card),
            ),
        ],
        isAwaitingEnrichment: input.isAwaitingEnrichment,
    };
}
